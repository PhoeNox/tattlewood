// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { SPEECH_HOLD_MS } from "../media/speechHold";
import { RETRY_PAUSE_MS } from "../media/steadyLink";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import { nameAt, showRoles, tableOf } from "./mediaTable.fixtures";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";

type Person = ModeratorSession | PlayerSession;

/** Whose frame is lit, as this person sees it, the own one included. */
function litFor(person: Person, moderator: ModeratorSession, ownName: string) {
  const lit = get(person.mesh.others)
    .filter(({ status }) => status?.speaking === true)
    .map(({ presence }) => nameAt(presence.seat, moderator));
  return (get(person.mesh.own).speaking ? [...lit, ownName] : lit).sort();
}

async function turnMicrophone(person: Person, on: boolean) {
  person.mesh.turnMicrophone(on);
  await everythingDelivered();
}

test("everyone sees the frame of whoever speaks lit, the own one included, and out shortly after", async () => {
  const { moderator, players: [anna, ben], media, pass } = await tableOf("Anna", "Ben");
  await turnMicrophone(anna, true);
  const [annasMicrophone] = media.microphones;
  expect(litFor(moderator, moderator, "Moderator")).toEqual([]);

  annasMicrophone.speak(true);
  await everythingDelivered();

  expect(litFor(moderator, moderator, "Moderator")).toEqual(["Anna"]);
  expect(litFor(ben, moderator, "Ben")).toEqual(["Anna"]);
  expect(litFor(anna, moderator, "Anna")).toEqual(["Anna"]);

  annasMicrophone.speak(false);
  await pass(SPEECH_HOLD_MS);

  expect(litFor(moderator, moderator, "Moderator")).toEqual([]);
  expect(litFor(ben, moderator, "Ben")).toEqual([]);
  expect(litFor(anna, moderator, "Anna")).toEqual([]);
});

test("a frame stays lit between words and goes out only after a longer silence, without flickering", async () => {
  const { moderator, players: [anna], media, pass } = await tableOf("Anna");
  await turnMicrophone(anna, true);
  const [microphone] = media.microphones;
  const lit: boolean[][] = [];
  moderator.mesh.others.subscribe((others) =>
    lit.push(others.map(({ status }) => status?.speaking === true)));

  microphone.speak(true);
  await everythingDelivered();
  for (let word = 0; word < 3; word += 1) {
    microphone.speak(false);
    await pass(SPEECH_HOLD_MS - 100);
    microphone.speak(true);
    await everythingDelivered();
  }
  expect(litFor(moderator, moderator, "Moderator")).toEqual(["Anna"]);

  microphone.speak(false);
  await pass(SPEECH_HOLD_MS - 1);
  expect(litFor(moderator, moderator, "Moderator")).toEqual(["Anna"]);
  await pass(1);
  expect(litFor(moderator, moderator, "Moderator")).toEqual([]);
  const changes = lit.map(([isLit]) => isLit)
    .filter((isLit, index, all) => isLit !== all[index - 1]);
  expect(changes).toEqual([false, true, false]);
});

test("a microphone that is off lights no frame, even when it is turned off in the middle of a word", async () => {
  const { moderator, players: [anna, ben], media } = await tableOf("Anna", "Ben");
  await turnMicrophone(anna, true);
  media.microphones[0].speak(true);
  await everythingDelivered();
  expect(litFor(ben, moderator, "Ben")).toEqual(["Anna"]);

  await turnMicrophone(anna, false);

  expect(litFor(ben, moderator, "Ben")).toEqual([]);
  expect(litFor(moderator, moderator, "Moderator")).toEqual([]);
  expect(litFor(anna, moderator, "Anna")).toEqual([]);
  await turnMicrophone(anna, true);
  expect(litFor(ben, moderator, "Ben")).toEqual([]);
  expect(litFor(anna, moderator, "Anna")).toEqual([]);
});

test("a frame is lit for the Moderator's voice, at night, and for a person without a Camera", async () => {
  const { moderator, players: [anna], media } = await tableOf("Anna", "Ben");
  await showRoles(moderator);
  await turnMicrophone(moderator, true);

  media.microphones[0].speak(true);
  await everythingDelivered();

  expect(get(anna.mesh.camerasHidden)).toBe(true);
  expect(get(anna.mesh.own).camera).toBe("off");
  expect(litFor(anna, moderator, "Anna")).toEqual(["Moderator"]);
  expect(litFor(moderator, moderator, "Moderator")).toEqual(["Moderator"]);
});

test("each browser tells its own voice directly, so frames also light while the Moderator is offline", async () => {
  const { moderator, players: [anna, ben], media } = await tableOf("Anna", "Ben");
  await turnMicrophone(anna, true);
  moderator.close();
  await everythingDelivered();

  media.microphones[0].speak(true);
  await everythingDelivered();

  expect(litFor(ben, moderator, "Ben")).toEqual(["Anna"]);
  expect(litFor(anna, moderator, "Anna")).toEqual(["Anna"]);
});

test("no frame stays lit over a broken connection, and it lights again when the connection is back", async () => {
  const { moderator, players: [anna], media, pass } = await tableOf("Anna");
  await turnMicrophone(anna, true);
  media.microphones[0].speak(true);
  await everythingDelivered();

  media.breakLinks();
  expect(litFor(moderator, moderator, "Moderator")).toEqual([]);
  await pass(RETRY_PAUSE_MS);

  expect(litFor(moderator, moderator, "Moderator")).toEqual(["Anna"]);
});
