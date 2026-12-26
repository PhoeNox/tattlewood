// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { ATTEMPT_LIMIT_MS, RETRY_PAUSE_MS } from "../media/steadyLink";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import { admitEveryone, cuttable, seenBy, tableOf, turnOn, watching } from "./mediaTable.fixtures";
import { ABSENCE_LIMIT_MS } from "./seatPresences";
import { emptyPlayerStorage, playerOf } from "./sessions.fixtures";

test("a connection that is back shows picture, voice and status as they are by then", async () => {
  const { moderator, players: [anna, ben], media, pass } = await tableOf("Anna", "Ben");
  await turnOn(anna, "camera");
  await turnOn(ben, "microphone");

  media.breakLinks();
  expect(seenBy(moderator, moderator).Anna).toMatch(/^failed, picture none, voice none/);
  anna.mesh.turnMicrophone(true);
  ben.mesh.turnMicrophone(false);
  anna.mesh.turnCamera(false);
  await pass(RETRY_PAUSE_MS);

  expect(seenBy(moderator, moderator)).toEqual({
    Anna: "connected, picture none, voice voice 2, microphone on",
    Ben: "connected, picture none, voice silence, microphone off",
  });
  expect(seenBy(ben, moderator).Anna)
    .toBe("connected, picture none, voice voice 2, microphone on");
});

test("Players whose connection breaks while the Moderator is offline are connected again after the return", async () => {
  const { moderator, players: [anna, ben], media, host, pass } = await tableOf("Anna", "Ben");
  await turnOn(anna, "camera", "microphone");
  moderator.close();
  await everythingDelivered();
  media.breakLinks();
  const seenByBen = watching(ben, moderator);

  await pass(10 * (ATTEMPT_LIMIT_MS + RETRY_PAUSE_MS));

  expect(seenBy(ben, moderator).Anna).not.toMatch(/^connected/);
  expect(seenByBen.Anna.filter((state) => state.startsWith("connected"))).toEqual([]);
  const returned = host();
  await pass(ATTEMPT_LIMIT_MS);
  await pass(RETRY_PAUSE_MS + 1);

  const annaBack = "connected, picture picture 1, voice voice 1, microphone on";
  expect(seenBy(ben, returned).Anna).toBe(annaBack);
  expect(seenBy(returned, returned).Anna).toBe(annaBack);
  expect(seenBy(anna, returned).Ben).toMatch(/^connected/);
});

test("nobody tries to connect with a Player who is gone, however long it takes", async () => {
  const { players: [anna, ben, clara], media, pass } = await tableOf("Anna", "Ben", "Clara");
  clara.close();
  await pass(ABSENCE_LIMIT_MS);
  const attemptsBefore = media.turnRelays.length;

  await pass(10 * (ATTEMPT_LIMIT_MS + RETRY_PAUSE_MS));

  expect(media.turnRelays).toHaveLength(attemptsBefore);
  expect(get(anna.mesh.others)).toHaveLength(2);
  expect(get(ben.mesh.others)).toHaveLength(2);
});

test("a tab that a later one replaced releases its devices and plays nothing, and takes part again with them off once the later one is closed", async () => {
  const { moderator, players: [olderTab], storages, media, join, pass } = await tableOf("Anna");
  await turnOn(olderTab, "camera", "microphone");
  await pass(1);

  const laterTab = join("Anna", storages[0]);
  await everythingDelivered();

  expect(get(olderTab.mesh.own)).toEqual({
    takesPart: false, replaced: true, microphone: "off", camera: "off", speaking: false,
  });
  expect(get(olderTab.mesh.others)).toEqual([]);
  expect(media.cameras.map(({ isReleased }) => isReleased)).toEqual([true]);
  expect(media.microphones.map(({ isReleased }) => isReleased)).toEqual([true]);
  await turnOn(olderTab, "camera", "microphone");
  expect(media.cameras).toHaveLength(1);
  expect(media.microphones).toHaveLength(1);
  expect(get(laterTab.mesh.own)).toMatchObject({ takesPart: true, replaced: false });

  laterTab.close();
  await pass(ABSENCE_LIMIT_MS);

  expect(get(olderTab.mesh.own)).toEqual({
    takesPart: true, replaced: false, microphone: "off", camera: "off", speaking: false,
  });
  expect(seenBy(olderTab, moderator).Moderator).toMatch(/^connected/);
  await turnOn(olderTab, "camera");
  expect(get(olderTab.mesh.own).camera).toBe("on");
});

test("whoever waits for admission is not told that another tab takes part", async () => {
  const { join } = await tableOf();

  const waiting = join("Anna");
  await everythingDelivered();

  expect(get(waiting.mesh.own)).toMatchObject({ takesPart: false, replaced: false });
});

test("a page that the Moderator refuses for another Seat than its own is not told that another tab takes part", async () => {
  const { room, media, clock, moderator, pass } = await tableOf("Ben");
  const storage = emptyPlayerStorage();
  const firstLine = cuttable(room.join());
  const firstTab = playerOf(firstLine.room, "Anna", storage, clock, media);
  await everythingDelivered();
  const secondTab = playerOf(room.join(), "Anna", storage, clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  expect(get(moderator.game).seats).toHaveLength(3);

  firstLine.cut();
  secondTab.close();
  await pass(ABSENCE_LIMIT_MS);
  firstLine.letThrough();
  await everythingDelivered();

  expect(get(firstTab.mesh.own)).toMatchObject({ takesPart: false, replaced: false });
  expect(get(firstTab.mesh.others)).toEqual([]);
});
