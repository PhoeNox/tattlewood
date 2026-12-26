// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { JoinedRoom } from "../connection/room";
import type { Clock } from "../shared/clock";
import {
  clockCorrectedBy, clockOffBy, clockThatSleeps, fakeClock, passing,
} from "../shared/fakeClock.fixtures";
import type { Timer } from "../table/timer";
import type { PlayerSession } from "./playerSession";
import {
  emptyGameStorage, emptyPlayerStorage, intercepted, moderatorOf, noticesOn, playerOf,
  seatEveryone,
} from "./sessions.fixtures";

/** Longer than any page needs to measure how far its clock is off. */
const SETTLE_MS = 5_000;
const MINUTE_MS = 60_000;

/** Anna's clock is 7 seconds ahead. Before any game, the Moderator gives the table 5 minutes. */
async function tableWithTimer(sleeper?: "Moderator" | "Anna") {
  const room = inMemoryRoom();
  const storage = emptyGameStorage();
  const clock = fakeClock();
  const pass = passing(clock);
  const sleepy = clockThatSleeps(clock);
  const moderatorsClock = sleeper === "Moderator" ? sleepy.clock : clock;
  const moderator = moderatorOf(room.host(), storage, moderatorsClock);
  let received = 0;
  let heldAnswers: (() => void)[] | undefined;
  const watched = (joined: JoinedRoom) => intercepted(joined, (message, passOn) => {
    received += 1;
    if (message?.type === "time" && heldAnswers) heldAnswers.push(passOn);
    else passOn();
  });
  let annasCorrection = 0;
  const annasOwnClock = sleeper === "Anna" ? sleepy.clock : clock;
  const annasClock = clockCorrectedBy(
    clockOffBy(annasOwnClock, () => 7_000), () => annasCorrection,
  );
  const annasStorage = emptyPlayerStorage();
  const joinAsAnna = () => {
    const joined = watched(room.join());
    return playerOf(joined, "Anna", annasStorage, annasClock);
  };
  const anna = joinAsAnna();
  await pass(SETTLE_MS);
  seatEveryone(moderator);
  moderator.act({ type: "startTimer", minutes: 5, message: "Come back" });
  await pass(0);
  return {
    room, storage, clock, moderator, pass, anna, joinAsAnna,
    annasTimer: (page: PlayerSession = anna) => timerOf(get(page.view), annasClock),
    moderatorsTimer: () => timerOf(get(moderator.game), moderatorsClock),
    correctAnna: (milliseconds: number) => (annasCorrection = milliseconds),
    /** Until the returned function is called, no answer about the time reaches Anna. */
    holdAnswers: () => {
      const held: (() => void)[] = [];
      heldAnswers = held;
      return () => {
        heldAnswers = undefined;
        held.forEach((passOn) => passOn());
      };
    },
    sleepFor: async (milliseconds: number) => {
      sleepy.sleep();
      await pass(milliseconds);
      sleepy.wake();
    },
    received: () => received,
  };
}

function timerOf(seen: { timer?: Timer } | undefined, clock: Clock) {
  const timer = seen?.timer;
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

const comeBack = { kind: "timeIsUp", message: "Come back" };

test("everyone is told for 3 seconds that the time is up, a Player also while the Moderator is away", async () => {
  const { moderator, pass, anna } = await tableWithTimer();
  const pages = [moderator, anna];
  await pass(5 * MINUTE_MS - 1);
  expect(pages.map(({ notice }) => get(notice))).toEqual([undefined, undefined]);
  await pass(1);
  expect(pages.map(({ notice }) => get(notice))).toEqual([comeBack, comeBack]);
  await pass(2_999);
  expect(pages.map(({ notice }) => get(notice))).toEqual([comeBack, comeBack]);
  await pass(1);
  expect(pages.map(({ notice }) => get(notice))).toEqual([undefined, undefined]);

  moderator.act({ type: "startTimer", minutes: 1, message: "" });
  await pass(0);
  moderator.close();
  await pass(MINUTE_MS);

  expect(get(anna.notice)).toEqual({ kind: "timeIsUp", message: "" });
});

test.each(["Moderator", "Anna"] as const)("after the computer of the $0 slept, everyone sees the right time left and is told on time", async (sleeper) => {
  const table = await tableWithTimer(sleeper);
  const { moderator, anna, pass, sleepFor, annasTimer, moderatorsTimer } = table;
  const notices = [moderator, anna].map(noticesOn);
  await pass(500);

  await sleepFor(MINUTE_MS);
  await pass(1_000);

  const left = 4 * MINUTE_MS - 1_500;
  expect([moderatorsTimer()?.left, annasTimer()?.left]).toEqual([left, left]);
  await pass(left - 1);
  expect(notices).toEqual([[], []]);
  await pass(1);
  expect(notices).toEqual([[comeBack], [comeBack]]);
});

test("after a sleep a Player is told in time also when the Moderator's answer is lost", async () => {
  const { anna, pass, sleepFor, annasTimer, holdAnswers } = await tableWithTimer("Anna");
  const notices = noticesOn(anna);
  await pass(500);
  holdAnswers();

  await sleepFor(5 * MINUTE_MS - 1_500);
  await pass(500);
  expect(annasTimer()?.left).toBe(500);
  await pass(3_000);

  expect(notices).toEqual([comeBack]);
});

test("a correction of a Player's system clock that seems to end the Timer brings no false notice, and the right one comes on time", async () => {
  const { anna, pass, correctAnna, annasTimer, holdAnswers } = await tableWithTimer();
  const notices = noticesOn(anna);
  await pass(4 * MINUTE_MS);

  const passOnAnswers = holdAnswers();
  correctAnna(MINUTE_MS + 500);
  await pass(1_500);
  passOnAnswers();
  await pass(0);

  expect(annasTimer()?.left).toBe(MINUTE_MS - 1_500);
  await pass(MINUTE_MS - 1_501);
  expect(notices).toEqual([]);
  await pass(1);
  expect(notices).toEqual([comeBack]);
});
