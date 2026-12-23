// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import type { PictureSize } from "../media/pictureSize";
import type { InMemoryMedia, InMemoryNetwork } from "../media/inMemoryMedia.fixtures";
import { admitEveryone, tableOf } from "./mediaTable.fixtures";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import { emptyPlayerStorage, everythingDelivered, playerOf } from "./sessions.fixtures";

const nearbySeats = { width: 240, height: 180, maxBitrate: 130_000 };
const farSeats = { width: 160, height: 120, maxBitrate: 60_000 };

async function turnCamera(person: ModeratorSession | PlayerSession) {
  person.mesh.turnCamera(true);
  await everythingDelivered();
}

function sentSizes(media: InMemoryMedia) {
  return new Set(media.pictureSizesSent().map(({ width, height, maxBitrate }) =>
    `${width} x ${height}, ${maxBitrate}`));
}

function sizeText({ width, height, maxBitrate }: typeof nearbySeats) {
  return `${width} x ${height}, ${maxBitrate}`;
}

test("a Camera is captured and sent once at the size of the table, which changes with the 11th Seat and back, asking nothing of the browser and opening no connection", async () => {
  const names = Array.from({ length: 10 }, (_, index) => `Player ${index + 1}`);
  const { moderator, players: [anna], media, join } = await tableOf(...names);
  await turnCamera(anna);
  await turnCamera(moderator);
  const { cameras } = media;
  expect(cameras.map(({ size }) => size)).toEqual([nearbySeats, nearbySeats]);
  expect(sentSizes(media)).toEqual(new Set([sizeText(nearbySeats)]));

  join("Clara");
  await everythingDelivered();
  await admitEveryone(moderator);

  expect(get(moderator.game).seats).toHaveLength(11);
  const connections = media.turnRelays.length;
  expect(cameras.map(({ size }) => size)).toEqual([farSeats, farSeats]);
  expect(sentSizes(media)).toEqual(new Set([sizeText(farSeats)]));

  const { id: seat } = get(moderator.game).seats[1];
  moderator.act({ type: "deleteSeat", seat });
  await everythingDelivered();

  expect(cameras.map(({ size }) => size)).toEqual([nearbySeats, nearbySeats]);
  expect(sentSizes(media)).toEqual(new Set([sizeText(nearbySeats)]));
  expect(media.cameras).toBe(cameras);
  expect(cameras).toHaveLength(2);
  expect(media.turnRelays).toHaveLength(connections);
  expect(new Set(media.picturesReceived())).toEqual(
    new Set([get(anna.mesh.own).picture, get(moderator.mesh.own).picture]),
  );
});

test("a Seat counts although its Player is absent", async () => {
  const names = Array.from({ length: 10 }, (_, index) => `Player ${index + 1}`);
  const { moderator, media, join } = await tableOf(...names);
  await turnCamera(moderator);
  expect(media.cameras[0].size).toEqual(nearbySeats);
  const clara = join("Clara");
  await everythingDelivered();
  await admitEveryone(moderator);

  clara.close();
  await everythingDelivered();

  expect(media.cameras[0].size).toEqual(farSeats);
});

test("a Seat that comes while the browser still asks for the Camera is sent at the size of the table that results", async () => {
  const names = Array.from({ length: 9 }, (_, index) => `Player ${index + 1}`);
  const { moderator, room, clock, media, join } = await tableOf(...names);
  let opened = () => {};
  const asked = new Promise<void>((resolve) => (opened = resolve));
  const adaptersOf: InMemoryNetwork["adaptersOf"] = (person) => {
    const { connect, devices } = media.adaptersOf(person);
    const openCamera = async (size: PictureSize) => {
      await asked;
      return devices.openCamera(size);
    };
    return { connect, devices: { ...devices, openCamera } };
  };
  const anna = playerOf(room.join(), "Anna", emptyPlayerStorage(), clock, { adaptersOf });
  await everythingDelivered();
  await admitEveryone(moderator);
  anna.mesh.turnCamera(true);

  join("Clara");
  await everythingDelivered();
  await admitEveryone(moderator);
  opened();
  await everythingDelivered();

  expect(get(anna.mesh.own).camera).toBe("on");
  expect(media.cameras.map(({ size }) => size)).toEqual([farSeats]);
});
