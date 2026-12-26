// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import type { PictureSize } from "../media/pictureSize";
import type { InMemoryMedia, InMemoryNetwork } from "../media/inMemoryMedia.fixtures";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import { admitEveryone, tableOf } from "./mediaTable.fixtures";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import { emptyPlayerStorage, playerOf } from "./sessions.fixtures";
import { beginTalk, talk } from "./talkTable.fixtures";

const nearbySeats = { width: 240, height: 180, frameRate: 15, maxBitrate: 130_000 };
const farSeats = { width: 160, height: 120, frameRate: 15, maxBitrate: 60_000 };
const fewTalking = { width: 640, height: 480, frameRate: 24, maxBitrate: 800_000 };
const manyTalking = { width: 320, height: 240, frameRate: 15, maxBitrate: 250_000 };

async function turnCamera(person: ModeratorSession | PlayerSession) {
  person.mesh.turnCamera(true);
  await everythingDelivered();
}

function namesOf(count: number) {
  return Array.from({ length: count }, (_, index) => `Player ${index + 1}`);
}

function sentSizes(media: InMemoryMedia) {
  return new Set(media.pictureSizesSent().map(sizeText));
}

function sizeText({ width, height, frameRate, maxBitrate }: PictureSize) {
  return `${width} x ${height}, ${frameRate} per second, ${maxBitrate}`;
}

/** The browser opens a Camera only once the test lets it. */
function slowCameras(media: InMemoryMedia) {
  let open = () => {};
  const asked = new Promise<void>((resolve) => (open = resolve));
  const adaptersOf: InMemoryNetwork["adaptersOf"] = (person) => {
    const { connect, devices } = media.adaptersOf(person);
    const openCamera = async (size: PictureSize) => {
      await asked;
      return devices.openCamera(size);
    };
    return { connect, devices: { ...devices, openCamera } };
  };
  const network: InMemoryNetwork = { adaptersOf };
  return { network, open };
}

/** A table on which Anna's Camera is opened only once the test lets it. */
async function tableWithSlowAnna(...names: string[]) {
  const table = await tableOf(...names);
  const { room, clock, media, moderator } = table;
  const { network, open } = slowCameras(media);
  const anna = playerOf(room.join(), "Anna", emptyPlayerStorage(), clock, network);
  await everythingDelivered();
  await admitEveryone(moderator);
  const openCamera = async () => {
    open();
    await everythingDelivered();
  };
  return { ...table, anna, openCamera };
}

test("a Camera is captured and sent once at the size of the table, which changes with the 11th Seat and back, asking nothing of the browser and opening no connection", async () => {
  const { moderator, players: [anna], media, join } = await tableOf(...namesOf(10));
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
  const { moderator, media, join } = await tableOf(...namesOf(10));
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
  const { moderator, anna, openCamera, media, join } = await tableWithSlowAnna(...namesOf(9));
  anna.mesh.turnCamera(true);

  join("Clara");
  await everythingDelivered();
  await admitEveryone(moderator);
  await openCamera();

  expect(get(anna.mesh.own).camera).toBe("on");
  expect(media.cameras.map(({ size }) => size)).toEqual([farSeats]);
});

test("the fewer people are in a Private Talk, the better their pictures, and back at the table they are as small as before", async () => {
  const { moderator, players: [first, ...others], media } = await tableOf(...namesOf(11));
  await turnCamera(first);
  await turnCamera(moderator);
  const [firsts, moderators] = media.cameras;
  const sizes: PictureSize[] = [];

  for (const joining of others) {
    await beginTalk(joining, first);
    sizes.push(firsts.size);
  }

  const twoToFour = Array<PictureSize>(3).fill(fewTalking);
  const fiveToTen = Array<PictureSize>(6).fill(manyTalking);
  expect(sizes).toEqual([...twoToFour, ...fiveToTen, farSeats]);
  expect(moderators.size).toEqual(farSeats);

  await talk(others[0], { type: "leave" });
  expect(firsts.size).toEqual(manyTalking);
  await talk(first, { type: "leave" });

  expect(firsts.size).toEqual(farSeats);
  expect(media.cameras).toHaveLength(2);
});

test("each one in a Private Talk is sent the pictures of the others at its size, while the table goes on at its own", async () => {
  const { moderator, players: [anna, ben], media } = await tableOf("Anna", "Ben", "Clara");
  await turnCamera(moderator);
  await turnCamera(anna);

  await beginTalk(anna, ben);

  expect(media.arriving("Ben", "Anna")?.sizes.at(-1)).toEqual(fewTalking);
  expect(media.arriving("Clara", "Moderator")?.sizes.at(-1)).toEqual(nearbySeats);
  expect(sentSizes(media)).toEqual(new Set([sizeText(nearbySeats), sizeText(fewTalking)]));

  await talk(anna, { type: "leave" });

  expect(sentSizes(media)).toEqual(new Set([sizeText(nearbySeats)]));
});

test("a Camera that is turned on in a Private Talk is opened at the size of the talk", async () => {
  const { players: [anna, ben], media } = await tableOf("Anna", "Ben");
  await beginTalk(anna, ben);

  await turnCamera(anna);

  expect(media.cameras.map(({ size }) => size)).toEqual([fewTalking]);
});

async function beginAndLeaveTalk(asking: PlayerSession, asked: PlayerSession) {
  await beginTalk(asking, asked);
  await talk(asking, { type: "leave" });
}

test.each([
  { meanwhile: "a Private Talk begins", happen: beginTalk, size: fewTalking },
  { meanwhile: "a Private Talk begins and ends", happen: beginAndLeaveTalk, size: nearbySeats },
])("a Camera that the browser still opens while $meanwhile takes the size that then holds", async ({ happen, size }) => {
  const { players: [ben], anna, openCamera, media } = await tableWithSlowAnna("Ben");
  anna.mesh.turnCamera(true);

  await happen(anna, ben);
  await openCamera();

  expect(media.cameras.map((camera) => camera.size)).toEqual([size]);
});

test("someone in a Private Talk who is not reached still counts for the size of its pictures", async () => {
  const { players: [first, ...others], media } = await tableOf(...namesOf(5));
  await turnCamera(first);
  for (const joining of others) await beginTalk(joining, first);

  media.breakLinksBetween("Player 1", "Player 2");
  await everythingDelivered();

  expect(get(first.talks).ownTalk?.separatedFrom).toHaveLength(1);
  expect(media.cameras[0].size).toEqual(manyTalking);
});
