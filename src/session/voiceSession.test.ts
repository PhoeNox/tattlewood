// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { silence } from "../media/inMemoryMedia.fixtures";
import { RETRY_PAUSE_MS } from "../media/steadyLink";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import {
  act, admitEveryone, nameAt, neverDismissed, showRoles, tableOf,
} from "./mediaTable.fixtures";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import { emptyPlayerStorage, playerOf } from "./sessions.fixtures";

type Person = ModeratorSession | PlayerSession;

/** Whom this person hears. */
function voicesHeardBy(person: Person, moderator: ModeratorSession) {
  const heard = get(person.mesh.others)
    .filter(({ sound }) => sound !== undefined && sound !== silence);
  return heard.map(({ presence }) => nameAt(presence.seat, moderator)).sort();
}

/** Whose microphone is off, as this person sees it. */
function silentFor(person: Person, moderator: ModeratorSession) {
  const silent = get(person.mesh.others).filter(({ status }) => status?.microphoneOn === false);
  return silent.map(({ presence }) => nameAt(presence.seat, moderator)).sort();
}

async function turnMicrophone(person: Person, on: boolean) {
  person.mesh.turnMicrophone(on);
  await everythingDelivered();
}

test("everyone hears each microphone that is on, also of the dead and at night, without turning on anything", async () => {
  const { moderator, players: [anna, ben], media } = await tableOf("Anna", "Ben");
  expect(media.microphones).toEqual([]);

  await turnMicrophone(anna, true);
  await turnMicrophone(moderator, true);

  expect(voicesHeardBy(moderator, moderator)).toEqual(["Anna"]);
  expect(voicesHeardBy(anna, moderator)).toEqual(["Moderator"]);
  expect(voicesHeardBy(ben, moderator)).toEqual(["Anna", "Moderator"]);

  const { seats: [annas] } = get(moderator.game);
  await showRoles(moderator);
  await act(moderator, { type: "changeLife", seat: annas.id, life: "dead" });

  expect(get(ben.mesh.camerasHidden)).toBe(true);
  expect(voicesHeardBy(moderator, moderator)).toEqual(["Anna"]);
  expect(voicesHeardBy(ben, moderator)).toEqual(["Anna", "Moderator"]);
});

test("whoever waits hears nobody and is heard by nobody until they get a Seat", async () => {
  const { moderator, players: [anna], media, join } = await tableOf("Anna");
  await turnMicrophone(anna, true);

  const ben = join("Ben");
  await turnMicrophone(ben, true);
  expect(get(ben.mesh.others)).toEqual([]);
  expect(get(ben.mesh.own)).toMatchObject({ takesPart: false, microphone: "off" });
  expect(media.microphones).toHaveLength(1);

  await admitEveryone(moderator);
  expect(voicesHeardBy(ben, moderator)).toEqual(["Anna"]);
  await turnMicrophone(ben, true);
  expect(voicesHeardBy(anna, moderator)).toEqual(["Ben"]);
});

test("a microphone that is turned off is released and sent to nobody, and everyone knows it", async () => {
  const { moderator, players: [anna, ben], media } = await tableOf("Anna", "Ben");
  await turnMicrophone(anna, true);
  await turnMicrophone(ben, true);
  expect(silentFor(moderator, moderator)).toEqual([]);

  await turnMicrophone(anna, false);

  expect(media.microphones.map(({ isReleased }) => isReleased)).toEqual([true, false]);
  expect(get(anna.mesh.own).microphone).toBe("off");
  expect(new Set(media.voicesReceived())).toEqual(new Set([media.microphones[1].sound]));
  expect(silentFor(moderator, moderator)).toEqual(["Anna"]);
  expect(silentFor(ben, moderator)).toEqual(["Anna", "Moderator"]);
});

test("the others hear and know of a microphone while the Moderator is offline", async () => {
  const { moderator, players: [anna, ben] } = await tableOf("Anna", "Ben");
  moderator.close();
  await everythingDelivered();

  await turnMicrophone(anna, true);
  expect(voicesHeardBy(ben, moderator)).toEqual(["Anna"]);
  expect(silentFor(ben, moderator)).not.toContain("Anna");

  await turnMicrophone(anna, false);
  expect(silentFor(ben, moderator)).toContain("Anna");
});

test("a microphone is off after a reload until it is turned on again", async () => {
  const { moderator, players, storages, media, join } = await tableOf("Anna");
  await turnMicrophone(players[0], true);
  players[0].close();

  const anna = join("Anna", storages[0]);
  await everythingDelivered();

  expect(get(anna.mesh.own).microphone).toBe("off");
  expect(voicesHeardBy(moderator, moderator)).toEqual([]);
  expect(media.microphones.map(({ isReleased }) => isReleased)).toEqual([true]);
});

test("a voice is heard again once a broken connection is back", async () => {
  const { moderator, players: [anna], media, pass } = await tableOf("Anna");
  await turnMicrophone(anna, true);

  media.breakLinks();
  expect(voicesHeardBy(moderator, moderator)).toEqual([]);
  expect(silentFor(moderator, moderator)).toEqual([]);
  await pass(RETRY_PAUSE_MS);

  expect(voicesHeardBy(moderator, moderator)).toEqual(["Anna"]);
});

test.each(["refused", "missing", "failed"] as const)(
  "a device that is %s leaves the other one usable",
  async (reason) => {
    const { moderator, players: [anna, ben], media } = await tableOf("Anna", "Ben");
    media.failMicrophones(reason);
    anna.mesh.turnMicrophone(true);
    anna.mesh.turnCamera(true);
    await everythingDelivered();
    media.failMicrophones(undefined);
    media.failCameras(reason);
    ben.mesh.turnMicrophone(true);
    ben.mesh.turnCamera(true);
    await everythingDelivered();

    expect(get(anna.mesh.own)).toMatchObject({ microphone: reason, camera: "on" });
    expect(get(ben.mesh.own)).toMatchObject({ microphone: "on", camera: reason });
    expect(voicesHeardBy(moderator, moderator)).toEqual(["Ben"]);
    expect(media.picturesReceived()).toContain(media.cameras[0].picture);

    ben.mesh.turnCamera(false);
    await turnMicrophone(anna, true);
    expect(voicesHeardBy(moderator, moderator)).toEqual(["Anna", "Ben"]);
  },
);

test("a microphone that ends by itself has failed, while the Camera stays on", async () => {
  const { moderator, players: [anna], media } = await tableOf("Anna");
  anna.mesh.turnCamera(true);
  await turnMicrophone(anna, true);

  media.microphones[0].unplug();
  await everythingDelivered();

  expect(get(anna.mesh.own)).toMatchObject({ microphone: "failed", camera: "on" });
  expect(media.voicesReceived()).toEqual([]);
  expect(silentFor(moderator, moderator)).toEqual(["Anna"]);
});

test("whoever leaves the screen or a closed Room has their microphone released", async () => {
  const { moderator, players: [anna, ben], media } = await tableOf("Anna", "Ben");
  for (const person of [moderator, anna, ben]) await turnMicrophone(person, true);

  anna.close();
  expect(media.microphones.map(({ isReleased }) => isReleased)).toEqual([false, true, false]);
  moderator.leave();
  await everythingDelivered();

  expect(media.microphones.map(({ isReleased }) => isReleased)).toEqual([true, true, true]);
});

test("once their Seat is deleted, a Player hears nobody and is heard by nobody, whatever their browser does", async () => {
  const { moderator, players: [anna], room, media, clock } = await tableOf("Anna");
  const joined = neverDismissed(room.join());
  const ben = playerOf(joined, "Ben", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  for (const person of [moderator, anna, ben]) await turnMicrophone(person, true);
  expect(voicesHeardBy(ben, moderator)).toEqual(["Anna", "Moderator"]);

  const { seats } = get(moderator.game);
  await act(moderator, { type: "deleteSeat", seat: seats[1].id });
  await turnMicrophone(ben, false);
  await turnMicrophone(ben, true);

  expect(voicesHeardBy(ben, moderator)).toEqual([]);
  expect(voicesHeardBy(anna, moderator)).toEqual(["Moderator"]);
  const [moderators, annas] = media.microphones.map(({ sound }) => sound);
  expect(new Set(media.voicesReceived())).toEqual(new Set([moderators, annas]));
});
