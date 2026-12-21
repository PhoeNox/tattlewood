// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import type { OtherMedia } from "../media/mesh";
import { ATTEMPT_LIMIT_MS, RETRY_PAUSE_MS } from "../media/steadyLink";
import { admitEveryone, cuttable, nameAt, tableOf } from "./mediaTable.fixtures";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import { ABSENCE_LIMIT_MS } from "./seatPresences";
import { emptyPlayerStorage, everythingDelivered, playerOf } from "./sessions.fixtures";

type Person = ModeratorSession | PlayerSession;

/** What a person has of another one: how far the connection is, what is shown and heard. */
function stateOf({ connection, picture, sound, microphoneOn }: OtherMedia) {
  const microphone = microphoneOn === undefined ? "?" : microphoneOn ? "on" : "off";
  return `${connection}, picture ${picture?.id ?? "none"}, voice ${sound?.id ?? "none"}, microphone ${microphone}`;
}

/** Every state each other person was in for this one, one after another, from now on. */
function watching(person: Person, moderator: ModeratorSession) {
  const history: Record<string, string[]> = {};
  person.mesh.others.subscribe((others) => {
    for (const other of others) {
      const name = nameAt(other.presence.seat, moderator);
      const states = (history[name] ??= []);
      const state = stateOf(other);
      if (states.at(-1) !== state) states.push(state);
    }
  });
  return history;
}

/** The state each other person is in now, by name. */
function seenBy(person: Person, moderator: ModeratorSession) {
  return Object.fromEntries(get(person.mesh.others).map((other) =>
    [nameAt(other.presence.seat, moderator), stateOf(other)]));
}

/** Players with their devices on, whose game connections the test can cut. */
async function tableWithCuttableLines(...names: string[]) {
  const table = await tableOf();
  const { room, media, clock, moderator } = table;
  const lines = names.map((name) => {
    const line = cuttable(room.join());
    return { ...line, player: playerOf(line.room, name, emptyPlayerStorage(), clock, media) };
  });
  await everythingDelivered();
  await admitEveryone(moderator);
  return { ...table, lines, players: lines.map(({ player }) => player) };
}

async function turnOn(person: Person, ...devices: ("camera" | "microphone")[]) {
  if (devices.includes("camera")) person.mesh.turnCamera(true);
  if (devices.includes("microphone")) person.mesh.turnMicrophone(true);
  await everythingDelivered();
}

test("Players go on seeing and hearing each other while the Moderator is offline, and what they turn on or off meanwhile takes effect", async () => {
  const { moderator, players: [anna, ben, clara], media, pass } = await tableOf("Anna", "Ben", "Clara");
  await turnOn(anna, "camera", "microphone");
  await turnOn(ben, "microphone");
  const annaSeenByBen = "connected, picture picture 1, voice voice 1, microphone on";
  const benSeenByClara = "connected, picture none, voice voice 2, microphone on";
  const seenByBen = watching(ben, moderator);
  const seenByClara = watching(clara, moderator);

  moderator.close();
  await pass(10 * ABSENCE_LIMIT_MS);

  expect(seenByBen.Anna).toEqual([annaSeenByBen]);
  expect(seenByClara.Ben).toEqual([benSeenByClara]);
  expect(seenBy(clara, moderator).Moderator).toMatch(/^failed/);

  await turnOn(clara, "microphone");
  await turnOn(ben, "camera");
  await turnOn(anna, "microphone");
  anna.mesh.turnCamera(false);
  ben.mesh.turnMicrophone(false);
  await everythingDelivered();

  expect(media.cameras.map(({ isReleased }) => isReleased)).toEqual([true, false]);
  expect(media.microphones.map(({ isReleased }) => isReleased)).toEqual([false, true, false]);
  expect(seenBy(ben, moderator)).toMatchObject({
    Anna: "connected, picture none, voice voice 1, microphone on",
    Clara: "connected, picture none, voice voice 3, microphone on",
  });
  expect(seenBy(clara, moderator)).toMatchObject({
    Anna: "connected, picture none, voice voice 1, microphone on",
    Ben: "connected, picture picture 2, voice silence, microphone off",
  });
});

const orders = [[0, 1, 2], [2, 1, 0], [1, 2, 0]];

test.each(orders)(
  "when the Moderator returns, what works between Players is not touched and everyone is connected with the Moderator again, Players returning in the order %j",
  async (...order) => {
    const { moderator, lines, players: [anna, ben, clara], host, pass } =
      await tableWithCuttableLines("Anna", "Ben", "Clara");
    await turnOn(anna, "camera", "microphone");
    await turnOn(ben, "microphone");
    await turnOn(clara, "camera");
    const watched = [anna, ben, clara].map((player) => watching(player, moderator));
    lines.forEach((line) => line.cut());
    moderator.close();
    await pass(10 * ABSENCE_LIMIT_MS);

    const returned = host();
    for (const index of order) {
      lines[index].letThrough();
      await pass(RETRY_PAUSE_MS);
    }
    await pass(ATTEMPT_LIMIT_MS + RETRY_PAUSE_MS);

    const [seenByAnna, seenByBen, seenByClara] = watched;
    expect(seenByAnna.Ben).toEqual(["connected, picture none, voice voice 2, microphone on"]);
    expect(seenByAnna.Clara).toEqual(["connected, picture picture 2, voice silence, microphone off"]);
    expect(seenByBen.Anna).toEqual(["connected, picture picture 1, voice voice 1, microphone on"]);
    expect(seenByClara.Ben).toEqual(["connected, picture none, voice voice 2, microphone on"]);
    expect(seenBy(returned, returned)).toEqual({
      Anna: "connected, picture picture 1, voice voice 1, microphone on",
      Ben: "connected, picture none, voice voice 2, microphone on",
      Clara: "connected, picture picture 2, voice silence, microphone off",
    });
    for (const player of [anna, ben, clara]) {
      expect(seenBy(player, returned).Moderator).toBe(
        "connected, picture none, voice silence, microphone off",
      );
    }
  },
);

test("a Player who arrives late connects with everyone again after the Moderator returned", async () => {
  const { moderator, players, host, join, pass } = await tableOf("Anna", "Ben");
  await turnOn(players[0], "camera", "microphone");
  moderator.close();
  await pass(10 * ABSENCE_LIMIT_MS);
  const returned = host();
  await pass(RETRY_PAUSE_MS);

  const clara = join("Clara");
  await everythingDelivered();
  await admitEveryone(returned);
  await pass(RETRY_PAUSE_MS);
  await turnOn(clara, "camera", "microphone");

  expect(seenBy(clara, returned)).toEqual({
    Moderator: "connected, picture none, voice silence, microphone off",
    Anna: "connected, picture picture 1, voice voice 1, microphone on",
    Ben: "connected, picture none, voice silence, microphone off",
  });
  for (const person of [returned, players[0], players[1]]) {
    expect(seenBy(person, returned).Clara)
      .toBe("connected, picture picture 2, voice voice 2, microphone on");
  }
});

test("a brief break of the game connection of one Player interrupts neither their picture nor their voice, and what they turn off meanwhile takes effect", async () => {
  const { moderator, lines, players: [anna, ben], pass } = await tableWithCuttableLines("Anna", "Ben");
  await turnOn(anna, "camera", "microphone");
  const seenByBen = watching(ben, moderator);
  const seenByModerator = watching(moderator, moderator);

  lines[0].cut();
  await pass(ABSENCE_LIMIT_MS - 1);
  expect(seenBy(ben, moderator).Anna)
    .toBe("connected, picture picture 1, voice voice 1, microphone on");
  anna.mesh.turnMicrophone(false);
  await everythingDelivered();
  expect(seenBy(ben, moderator).Anna)
    .toBe("connected, picture picture 1, voice silence, microphone off");
  anna.mesh.turnMicrophone(true);
  await everythingDelivered();
  lines[0].letThrough();
  await pass(RETRY_PAUSE_MS);

  for (const history of [seenByBen.Anna, seenByModerator.Anna]) {
    expect(history.map((state) => state.split(", ").slice(0, 2).join(", "))).toEqual(
      Array(history.length).fill("connected, picture picture 1"),
    );
  }
  expect(get(anna.mesh.own)).toMatchObject({ takesPart: true, camera: "on" });
});

test("whoever has had no game connection for 30 s no longer takes part, and takes part again on returning", async () => {
  const { moderator, lines, players: [anna, ben], media, pass } =
    await tableWithCuttableLines("Anna", "Ben");
  await turnOn(anna, "camera", "microphone");
  await turnOn(ben, "microphone");

  lines[0].cut();
  await pass(ABSENCE_LIMIT_MS - 1);
  expect(Object.keys(seenBy(ben, moderator))).toContain("Anna");
  await pass(1);

  for (const person of [moderator, ben]) {
    expect(Object.keys(seenBy(person, moderator))).not.toContain("Anna");
  }
  expect(media.picturesReceived()).toEqual([]);
  expect(media.voicesReceived()).toEqual([media.microphones[1].sound]);
  expect(get(anna.mesh.own)).toMatchObject({ takesPart: true, camera: "on", microphone: "on" });

  lines[0].letThrough();
  await pass(RETRY_PAUSE_MS);

  const annaBack = "connected, picture picture 1, voice voice 1, microphone on";
  expect(seenBy(ben, moderator).Anna).toBe(annaBack);
  expect(seenBy(moderator, moderator).Anna).toBe(annaBack);
  expect(seenBy(anna, moderator)).toMatchObject({
    Moderator: "connected, picture none, voice silence, microphone off",
    Ben: "connected, picture none, voice voice 2, microphone on",
  });
});

test("what the Moderator's browser keeps about who takes part is forgotten with the Room, also after Players left", async () => {
  const { moderator, players, gameStorage, pass } = await tableOf("Anna", "Ben");
  expect(gameStorage.presences().current).toHaveLength(2);

  moderator.leave();
  players.forEach((player) => player.close());
  await pass(10 * ABSENCE_LIMIT_MS);

  expect(gameStorage.presences()).toEqual({ current: [], known: [] });
  expect(gameStorage.room()).toBeUndefined();
});
