// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { JoinedRoom } from "../connection/room";
import type { Clock } from "../shared/clock";
import { clockOffBy, fakeClock, passing } from "../shared/fakeClock.fixtures";
import type { PlayerSession } from "./playerSession";
import {
  emptyGameStorage, emptyPlayerStorage, intercepted, moderatorOf, playerOf, seatEveryone,
} from "./sessions.fixtures";

/** Longer than any page needs to measure how far its clock is off. */
const SETTLE_MS = 5_000;
const MINUTE_MS = 60_000;

/** Anna's clock is 7 seconds ahead. Before any game, the Moderator gives the table 5 minutes. */
async function tableWithTimer() {
  const room = inMemoryRoom();
  const storage = emptyGameStorage();
  const clock = fakeClock();
  const pass = passing(clock);
  const moderator = moderatorOf(room.host(), storage, clock);
  let received = 0;
  const counted = (joined: JoinedRoom) => intercepted(joined, (_, passOn) => {
    received += 1;
    passOn();
  });
  const annasClock = clockOffBy(clock, () => 7_000);
  const annasStorage = emptyPlayerStorage();
  const joinAsAnna = () => {
    const joined = counted(room.join());
    return playerOf(joined, "Anna", annasStorage, annasClock);
  };
  const anna = joinAsAnna();
  await pass(SETTLE_MS);
  seatEveryone(moderator);
  moderator.act({ type: "startTimer", minutes: 5, message: "Come back" });
  await pass(0);
  const annasTimer = (page: PlayerSession = anna) => timerSeenBy(page, annasClock);
  return {
    room, storage, clock, moderator, pass, anna, joinAsAnna, annasTimer, received: () => received,
  };
}

function timerSeenBy(player: PlayerSession, clock: Clock) {
  const timer = get(player.view)?.timer;
  return timer && { left: timer.end - clock.steadyNow(), message: timer.message };
}

test("a Player whose clock is wrong sees the time left, also after a reload, and is sent nothing while it runs down", async () => {
  const { pass, anna, joinAsAnna, annasTimer, received } = await tableWithTimer();
  expect(annasTimer()).toEqual({ left: 5 * MINUTE_MS, message: "Come back" });
  anna.close();
  const reloaded = joinAsAnna();
  await pass(SETTLE_MS);
  const receivedBefore = received();

  await pass(MINUTE_MS);
  expect(annasTimer(reloaded)?.left).toBe(4 * MINUTE_MS - SETTLE_MS);
  await pass(4 * MINUTE_MS);

  expect(annasTimer(reloaded)?.left).toBe(-SETTLE_MS);
  expect(received()).toBe(receivedBefore);
});

test("the time runs on for a Player while the Moderator is away, and is the same after the return", async () => {
  const { room, storage, clock, moderator, pass, annasTimer } = await tableWithTimer();
  moderator.close();
  await pass(MINUTE_MS);
  expect(annasTimer()?.left).toBe(4 * MINUTE_MS);

  // the steady clock of a page opened anew cannot be compared with that of the one before
  const clockOfNewPage = { ...clock, steadyNow: () => clock.steadyNow() - 30_000 };
  const returned = moderatorOf(room.host(), storage, clockOfNewPage);
  await pass(SETTLE_MS);

  const left = 4 * MINUTE_MS - SETTLE_MS;
  expect(get(returned.game).timer!.end - clockOfNewPage.steadyNow()).toBe(left);
  expect(annasTimer()).toEqual({ left, message: "Come back" });
});
