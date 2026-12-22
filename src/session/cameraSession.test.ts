// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { STATUS_LIMIT } from "../media/calmStatus";
import type { ConnectMedia, MediaLink } from "../media/mediaLink";
import { RETRY_PAUSE_MS } from "../media/steadyLink";
import { admitEveryone, nameAt, neverDismissed, tableOf } from "./mediaTable.fixtures";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import { emptyPlayerStorage, everythingDelivered, playerOf } from "./sessions.fixtures";

type Person = ModeratorSession | PlayerSession;

/** Whose Camera this person sees, by name. */
function camerasSeenBy(person: Person, moderator: ModeratorSession) {
  const seen = get(person.mesh.others).filter(({ picture }) => picture !== undefined);
  return Object.fromEntries(
    seen.map(({ presence, picture }) => [nameAt(presence.seat, moderator), picture]),
  );
}

function ownPicture(person: Person) {
  return get(person.mesh.own).picture;
}

function deviceOf(person: Person) {
  return get(person.mesh.own).camera;
}

async function turnCamera(person: Person, on: boolean) {
  person.mesh.turnCamera(on);
  await everythingDelivered();
}

test("everyone with a Seat and the Moderator see each Camera that is on, also of the dead", async () => {
  const { moderator, players: [anna, ben], media } = await tableOf("Anna", "Ben");
  moderator.act({ type: "changeLife", seat: get(moderator.game).seats[0].id, life: "dead" });
  expect([moderator, anna, ben].map(deviceOf)).toEqual(["off", "off", "off"]);
  expect(media.cameras).toEqual([]);

  await turnCamera(anna, true);
  await turnCamera(moderator, true);

  expect([moderator, anna, ben].map(deviceOf)).toEqual(["on", "on", "off"]);
  expect(media.cameras.map(({ picture }) => picture))
    .toEqual([ownPicture(anna), ownPicture(moderator)]);
  expect(camerasSeenBy(moderator, moderator)).toEqual({ Anna: ownPicture(anna) });
  expect(camerasSeenBy(anna, moderator)).toEqual({ Moderator: ownPicture(moderator) });
  expect(camerasSeenBy(ben, moderator))
    .toEqual({ Moderator: ownPicture(moderator), Anna: ownPicture(anna) });
});

test("whoever waits sees no Camera and can turn none on, until they get a Seat", async () => {
  const { moderator, players: [anna], media, join } = await tableOf("Anna");
  await turnCamera(anna, true);

  const ben = join("Ben");
  await turnCamera(ben, true);
  expect(get(ben.mesh.others)).toEqual([]);
  expect(get(ben.mesh.own)).toMatchObject({ takesPart: false, camera: "off" });
  expect(media.cameras).toHaveLength(1);

  await admitEveryone(moderator);
  expect(camerasSeenBy(ben, moderator)).toEqual({ Anna: ownPicture(anna) });
  await turnCamera(ben, true);
  expect(camerasSeenBy(anna, moderator)).toEqual({ Ben: ownPicture(ben) });
});

test("a Camera that is turned off is released and sent to nobody", async () => {
  const { moderator, players: [anna, ben], media } = await tableOf("Anna", "Ben");
  await turnCamera(anna, true);
  await turnCamera(ben, true);

  await turnCamera(anna, false);

  expect(media.cameras.map(({ isReleased }) => isReleased)).toEqual([true, false]);
  expect(get(anna.mesh.own)).toEqual({
    takesPart: true, replaced: false, microphone: "off", camera: "off", speaking: false,
    unseen: false,
  });
  expect(camerasSeenBy(moderator, moderator)).toEqual({ Ben: ownPicture(ben) });
  expect(camerasSeenBy(ben, moderator)).toEqual({});
  expect(media.picturesReceived()).toEqual([ownPicture(ben), ownPicture(ben)]);
});

test("a Camera is off after a reload until it is turned on again", async () => {
  const { moderator, players, storages, media, join } = await tableOf("Anna");
  await turnCamera(players[0], true);
  players[0].close();

  const anna = join("Anna", storages[0]);
  await everythingDelivered();

  expect(deviceOf(anna)).toBe("off");
  expect(camerasSeenBy(moderator, moderator)).toEqual({});
  expect(media.cameras.map(({ isReleased }) => isReleased)).toEqual([true]);
});

test("a Camera is seen again once a broken connection is back", async () => {
  const { moderator, players: [anna], media, pass } = await tableOf("Anna");
  await turnCamera(anna, true);

  media.breakLinks();
  expect(camerasSeenBy(moderator, moderator)).toEqual({});
  await pass(RETRY_PAUSE_MS);

  expect(camerasSeenBy(moderator, moderator)).toEqual({ Anna: ownPicture(anna) });
});

test.each(["refused", "missing", "failed"] as const)(
  "a Camera whose device is %s is reported to its owner alone, who can try again",
  async (reason) => {
    const { moderator, players: [anna], media } = await tableOf("Anna");
    media.failCameras(reason);

    await turnCamera(anna, true);
    expect(get(anna.mesh.own)).toEqual({
      takesPart: true, replaced: false, microphone: "off", camera: reason, speaking: false,
      unseen: false,
    });
    expect(camerasSeenBy(moderator, moderator)).toEqual({});

    await turnCamera(anna, false);
    expect(deviceOf(anna)).toBe("off");

    media.failCameras(undefined);
    await turnCamera(anna, true);
    expect(camerasSeenBy(moderator, moderator)).toEqual({ Anna: ownPicture(anna) });
  },
);

test("a Camera whose device ends by itself has failed and is seen by nobody", async () => {
  const { moderator, players: [anna], media } = await tableOf("Anna");
  await turnCamera(anna, true);

  media.cameras[0].unplug();
  await everythingDelivered();

  expect(get(anna.mesh.own)).toEqual({
    takesPart: true, replaced: false, microphone: "off", camera: "failed", speaking: false,
    unseen: false,
  });
  expect(camerasSeenBy(moderator, moderator)).toEqual({});
});

test("the last click counts while the browser still asks for the device", async () => {
  const { players: [anna, ben], media } = await tableOf("Anna", "Ben");

  anna.mesh.turnCamera(true);
  expect(deviceOf(anna)).toBe("starting");
  await turnCamera(anna, false);
  [true, false, true].forEach(ben.mesh.turnCamera);
  await everythingDelivered();

  expect([anna, ben].map(deviceOf)).toEqual(["off", "on"]);
  expect(media.cameras.map(({ isReleased }) => isReleased)).toEqual([true, false]);
});

test("whoever leaves the screen or a closed Room has their Camera released, also while it starts", async () => {
  const { moderator, players: [anna, ben, clara], media } = await tableOf("Anna", "Ben", "Clara");
  await turnCamera(moderator, true);
  await turnCamera(anna, true);
  await turnCamera(ben, true);

  anna.close();
  expect(media.cameras.map(({ isReleased }) => isReleased)).toEqual([false, true, false]);
  clara.mesh.turnCamera(true);
  clara.close();
  moderator.leave();
  await everythingDelivered();

  expect(media.cameras.map(({ isReleased }) => isReleased)).toEqual([true, true, true, true]);
  await turnCamera(ben, true);
  expect(media.cameras).toHaveLength(4);
});

/** A Player whose browser can say anything about their Camera to everyone else. */
async function tellingAnything() {
  const table = await tableOf();
  const { room, media, clock, moderator } = table;
  const links: MediaLink[] = [];
  const connect: ConnectMedia = (...options) => {
    const link = media.connect(...options);
    links.push(link);
    return link;
  };
  const anna = playerOf(room.join(), "Anna", emptyPlayerStorage(), clock, { ...media, connect });
  await everythingDelivered();
  await admitEveryone(moderator);
  await turnCamera(anna, true);
  const shown: boolean[] = [];
  moderator.mesh.others.subscribe(([{ picture }]) => shown.push(picture !== undefined));
  const tell = (cameraOn: boolean, camerasHidden = false) =>
    links.forEach((link) => link.tell({ microphoneOn: false, cameraOn, speaking: false, camerasHidden }));
  return { ...table, shown, tell };
}

test("a Player cannot flood the others with changes of their Camera, but the last one counts", async () => {
  const { shown, tell, pass } = await tellingAnything();
  await pass(STATUS_LIMIT.milliseconds);

  for (let told = 0; told < 100; told += 1) tell(true);
  expect(shown).toEqual([true]);

  for (let told = 0; told < 100; told += 1) {
    tell(false);
    tell(true);
  }
  tell(false);
  expect(shown.length).toBeLessThanOrEqual(1 + STATUS_LIMIT.uses);
  expect(shown.at(-1)).toBe(true);

  await pass(STATUS_LIMIT.milliseconds);
  expect(shown.at(-1)).toBe(false);
  expect(shown.length).toBeLessThanOrEqual(2 + STATUS_LIMIT.uses);
});

test("a status that changes a few times per second is shown at once each time", async () => {
  const { shown, tell, pass } = await tellingAnything();
  const told = Array.from({ length: 40 }, (_, index) => index % 2 === 1);

  for (const cameraOn of told) {
    await pass(250);
    tell(cameraOn);
    expect(shown.at(-1)).toBe(cameraOn);
  }
  expect(shown).toHaveLength(1 + told.length);
});

test("a Player cannot hide the Cameras of the others by telling that it is night", async () => {
  const { moderator, tell } = await tellingAnything();

  tell(true, true);

  expect(get(moderator.mesh.camerasHidden)).toBe(false);
});

test("whoever tells that they hide the Cameras has an empty frame instead of a picture", async () => {
  const { moderator, tell } = await tellingAnything();
  expect(Object.keys(camerasSeenBy(moderator, moderator))).toEqual(["Anna"]);

  tell(true, true);

  expect(camerasSeenBy(moderator, moderator)).toEqual({});
});

test.each(["deleted", "given away"])(
  "once their Seat is %s, a Player sees nobody and is seen by nobody, whatever their browser does",
  async (fate) => {
    const { moderator, players: [anna, ben], room, media, clock, join } =
      await tableOf("Anna", "Ben");
    const joined = neverDismissed(room.join());
    const clara = playerOf(joined, "Clara", emptyPlayerStorage(), clock, media);
    await everythingDelivered();
    await admitEveryone(moderator);
    const removed = [ben, clara];
    for (const person of [anna, ...removed]) await turnCamera(person, true);
    const seats = get(moderator.game).seats.slice(1).map(({ id }) => id);

    if (fate === "deleted") {
      seats.forEach((seat) => moderator.act({ type: "deleteSeat", seat }));
    } else {
      seats.forEach(() => join("Someone new"));
      await everythingDelivered();
      get(moderator.arrivals).forEach(({ id }, index) => moderator.admit(id, seats[index]));
    }
    await everythingDelivered();
    await turnCamera(clara, false);
    await turnCamera(clara, true);

    removed.forEach((person) => expect(camerasSeenBy(person, moderator)).toEqual({}));
    expect(camerasSeenBy(anna, moderator)).toEqual({});
    expect(camerasSeenBy(moderator, moderator)).toEqual({ Anna: ownPicture(anna) });
    expect(new Set(media.picturesReceived())).toEqual(new Set([ownPicture(anna)]));
    expect(media.cameras[1].isReleased).toBe(true);
  },
);
