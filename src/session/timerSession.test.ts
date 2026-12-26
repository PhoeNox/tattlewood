// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { JoinedRoom } from "../connection/room";
import type { Clock } from "../shared/clock";
import {
  clockCorrectedBy, clockOffBy, clockThatSleeps, clockWithLateTimers, fakeClock, passing,
} from "../shared/fakeClock.fixtures";
import type { Timer } from "../table/timer";
import type { PlayerSession } from "./playerSession";
import {
  beginFirstDay, emptyGameStorage, emptyPlayerStorage, intercepted, moderatorOf, noticesOn,
  playerOf, seatEveryone,
} from "./sessions.fixtures";

/** Longer than any page needs to measure how far its clock is off. */
const SETTLE_MS = 5_000;
const MINUTE_MS = 60_000;

/** Anna's clock is 7 seconds ahead. Before any game, the Moderator gives the table 5 minutes. */
async function tableWithTimer({
  clockOfModerator = (clock: Clock) => clock,
  clockOfAnna = (clock: Clock) => clock,
} = {}) {
  const room = inMemoryRoom();
  const storage = emptyGameStorage();
  const clock = fakeClock();
  const pass = passing(clock);
  const moderatorsClock = clockOfModerator(clock);
  const moderator = moderatorOf(room.host(), storage, moderatorsClock);
  let received = 0;
  let heldTimes: (() => void)[] | undefined;
  let delay = 0;
  const counted = (joined: JoinedRoom) => intercepted(joined, (message, passOn) => {
    received += 1;
    if (message?.type === "time" && heldTimes) heldTimes.push(passOn);
    else if (delay > 0) clock.after(delay, passOn);
    else passOn();
  });
  /** From now on, what is sent to Anna takes so long. */
  const slowDown = (milliseconds: number) => (delay = milliseconds);
  /** Until the returned function is called, no answer about the time reaches Anna. */
  const holdTimes = () => {
    const held: (() => void)[] = [];
    heldTimes = held;
    return ({ areLost = false } = {}) => {
      heldTimes = undefined;
      if (!areLost) held.forEach((passOn) => passOn());
    };
  };
  let annasCorrection = 0;
  const annasOwnClock = clockOfAnna(clock);
  const annasClock = clockCorrectedBy(
    clockOffBy(annasOwnClock, () => 7_000), () => annasCorrection,
  );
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
  const annasTimer = (page: PlayerSession = anna) => timerOf(get(page.view), annasClock);
  const moderatorsTimer = () => timerOf(get(moderator.game), moderatorsClock);
  const correctAnna = (milliseconds: number) => (annasCorrection = milliseconds);
  return {
    room, storage, clock, moderator, pass, anna, joinAsAnna, annasTimer, holdTimes, slowDown,
    moderatorsTimer, annasClock, correctAnna,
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

test("a Timer that was replaced or stopped tells nobody anything", async () => {
  const { moderator, pass, anna } = await tableWithTimer();
  const [moderators, annas] = [moderator, anna].map(noticesOn);

  moderator.act({ type: "startTimer", minutes: 10, message: "Later" });
  await pass(6 * MINUTE_MS);
  moderator.act({ type: "stopTimer" });
  await pass(6 * MINUTE_MS);

  expect([moderators, annas]).toEqual([[], []]);
});

test("a Recall after the end of a Timer that no page has told of yet tells of the Recall alone", async () => {
  // as in hidden tabs, where the end has come before the timers that look for it
  const late = (clock: Clock) => clockWithLateTimers(clock, 10 * MINUTE_MS);
  const { moderator, pass, anna } = await tableWithTimer({
    clockOfModerator: late, clockOfAnna: late,
  });
  beginFirstDay(moderator);
  moderator.act({ type: "startTimer", minutes: 1, message: "Come back" });
  await pass(0);
  const notices = [moderator, anna].map(noticesOn);
  await pass(MINUTE_MS + 500);

  moderator.recall();
  await pass(0);

  const recall = { kind: "recall" };
  expect(notices).toEqual([[recall], [recall]]);
});

test("a Player on a slow link whose system clock has been put forward is told of a Recall", async () => {
  const { moderator, pass, anna, slowDown, correctAnna } = await tableWithTimer();
  beginFirstDay(moderator);
  await pass(0);
  const notices = noticesOn(anna);
  slowDown(3_000);
  correctAnna(10 * MINUTE_MS);

  moderator.recall();
  await pass(3_000);
  await pass(2_000);

  expect(notices).toEqual([{ kind: "recall" }]);
});

test("a page opened after the time was up is not told of it", async () => {
  const { room, storage, clock, moderator, pass, anna, joinAsAnna } = await tableWithTimer();
  moderator.close();
  anna.close();
  await pass(5 * MINUTE_MS + 1);

  const returned = moderatorOf(room.host(), storage, clock);
  const reloaded = joinAsAnna();
  const notices = [returned, reloaded].map(noticesOn);
  await pass(SETTLE_MS);

  expect(get(reloaded.view)?.timer).toBeDefined();
  expect(notices).toEqual([[], []]);
});

test.each([
  { page: "whose timers are a second late", lateness: 1_000, told: true },
  { page: "that was held up for long", lateness: 20_000, told: false },
])("a page $page is told that the time is up: $told", async ({ lateness, told }) => {
  const late = (clock: Clock) => clockWithLateTimers(clock, lateness);
  const { moderator, pass, anna } = await tableWithTimer({
    clockOfModerator: late, clockOfAnna: late,
  });
  const notices = [moderator, anna].map(noticesOn);

  await pass(6 * MINUTE_MS);

  const seen = told ? [comeBack, "gone"] : [];
  expect(notices).toEqual([seen, seen]);
});

/** Both pages keep their link while the computer of either sleeps. */
async function tableWithSleeper(sleeper: "Moderator" | "Anna") {
  let clockOfSleeper!: ReturnType<typeof clockThatSleeps>;
  const sleepy = (clock: Clock) => (clockOfSleeper = clockThatSleeps(clock)).clock;
  const table = await tableWithTimer({ [`clockOf${sleeper}`]: sleepy });
  const { moderator, anna, pass, moderatorsTimer, annasTimer } = table;
  const sleepFor = async (milliseconds: number) => {
    clockOfSleeper.sleep();
    await pass(milliseconds);
    clockOfSleeper.wake();
  };
  const left = () => [moderatorsTimer(), annasTimer()].map((timer) => timer?.left);
  const notices = [moderator, anna].map(noticesOn);
  return { ...table, sleepFor, left, notices };
}

test.each(["Moderator", "Anna"] as const)("after the computer of the $0 slept twice, everyone sees the right time left and is told on time", async (sleeper) => {
  const { pass, sleepFor, left, notices } = await tableWithSleeper(sleeper);

  await pass(500);
  await sleepFor(MINUTE_MS);
  await pass(1_000);
  expect(left()).toEqual([4 * MINUTE_MS - 1_500, 4 * MINUTE_MS - 1_500]);
  await sleepFor(2 * MINUTE_MS);
  await pass(1_000);
  expect(left()).toEqual([2 * MINUTE_MS - 2_500, 2 * MINUTE_MS - 2_500]);

  await pass(2 * MINUTE_MS - 2_501);
  expect(notices).toEqual([[], []]);
  await pass(1);
  expect(notices).toEqual([[comeBack], [comeBack]]);
});

test.each([
  { sleeper: "Moderator", told: [[], [comeBack, "gone"]] },
  { sleeper: "Anna", told: [[comeBack, "gone"], []] },
] as const)("when the computer of the $sleeper sleeps over the end, that page alone is not told, and nobody sees the Timer come back", async ({
  sleeper, told,
}) => {
  const { anna, pass, sleepFor, left, notices, annasClock } = await tableWithSleeper(sleeper);
  await pass(5 * MINUTE_MS - 500);
  await sleepFor(3 * MINUTE_MS);
  await pass(1_000);

  const seenLeft: number[] = [];
  anna.view.subscribe((view) => seenLeft.push(view!.timer!.end - annasClock.steadyNow()));
  expect(left()).toEqual([-3 * MINUTE_MS - 500, -3 * MINUTE_MS - 500]);
  await pass(MINUTE_MS);

  expect(Math.max(...seenLeft)).toBeLessThan(0);
  expect(notices).toEqual(told);
});

test("a Player who measures the time anew before the Moderator's page has caught up with a sleep sees the right time left", async () => {
  const { pass, sleepFor, annasTimer, correctAnna } = await tableWithSleeper("Moderator");
  await pass(500);
  await sleepFor(MINUTE_MS + 300);
  correctAnna(10 * MINUTE_MS);

  await pass(200);

  expect(annasTimer()?.left).toBe(4 * MINUTE_MS - 1_000);
});

test("a Player without a link to the Moderator is told on time after a sleep", async () => {
  const { moderator, pass, sleepFor, notices } = await tableWithSleeper("Anna");
  moderator.close();
  await pass(500);
  await sleepFor(2 * MINUTE_MS);

  await pass(3 * MINUTE_MS - 501);
  expect(notices[1]).toEqual([]);
  await pass(1);

  expect(notices[1]).toEqual([comeBack]);
});

test.each([
  { moderator: "turns out to be gone", isGone: true },
  { moderator: "does not answer", isGone: false },
])("after a sleep a Player sees the right time left also when the Moderator $moderator", async ({ isGone }) => {
  const { moderator, pass, sleepFor, annasTimer, holdTimes } = await tableWithSleeper("Anna");
  await pass(500);
  holdTimes();
  await sleepFor(2 * MINUTE_MS);
  await pass(1_000);

  if (isGone) moderator.close();
  await pass(isGone ? 0 : 3_000);

  const left = 3 * MINUTE_MS - 1_500;
  expect(annasTimer()?.left).toBe(isGone ? left : left - 3_000);
});

test("a correction of a Player's system clock that seems to end the Timer tells nothing before the Moderator's answer", async () => {
  const { anna, pass, correctAnna, holdTimes } = await tableWithTimer();
  const notices = noticesOn(anna);
  await pass(4 * MINUTE_MS);

  const passOnTimes = holdTimes();
  correctAnna(MINUTE_MS + 500);
  await pass(1_500);
  passOnTimes();
  await pass(MINUTE_MS - 1_501);
  expect(notices).toEqual([]);
  await pass(1);

  expect(notices).toEqual([comeBack]);
});

test("a Player on a slow link sees a new Timer at once and soon its right time, though the table keeps changing", async () => {
  const {
    moderator, pass, sleepFor, annasTimer, moderatorsTimer, notices, slowDown,
  } = await tableWithSleeper("Moderator");
  await sleepFor(20_000);
  const oneWay = 3_000;
  slowDown(oneWay);
  const changeEachSecond = async (seconds: number) => {
    for (let second = 0; second < seconds; second += 1) {
      moderator.act({ type: "wishToSpeak", raised: second % 2 === 0 });
      await pass(1_000);
    }
  };
  moderator.act({ type: "startTimer", minutes: 1, message: "Soon" });
  await changeEachSecond(3);
  expect(annasTimer()?.message).toBe("Soon");

  await changeEachSecond(6);

  const difference = annasTimer()!.left - moderatorsTimer()!.left;
  expect(Math.abs(difference)).toBeLessThanOrEqual(oneWay / 2);
  await pass(MINUTE_MS);
  expect(notices[1]).toEqual([{ ...comeBack, message: "Soon" }, "gone"]);
});

test("a Player does not see a new Timer by the time of the Moderator's page before the reload", async () => {
  const { room, storage, clock, moderator, pass, annasTimer, holdTimes } = await tableWithTimer();
  const stopHolding = holdTimes();
  moderator.close();
  const clockOfNewPage = { ...clock, steadyNow: () => clock.steadyNow() + 21_000 };
  const returned = moderatorOf(room.host(), storage, clockOfNewPage);
  await pass(SETTLE_MS);

  returned.act({ type: "startTimer", minutes: 1, message: "Come back" });
  await pass(0);
  expect(annasTimer()).toBeUndefined();
  stopHolding();
  await pass(0);

  expect(annasTimer()?.left).toBe(MINUTE_MS);
});

test("a Player whose questions about the time were lost sees a new Timer, and asks again later", async () => {
  const { moderator, pass, sleepFor, left, holdTimes } = await tableWithSleeper("Moderator");
  await sleepFor(20_000);
  const stopHolding = holdTimes();
  const start = { type: "startTimer", minutes: 1, message: "Come back" } as const;
  moderator.act(start);
  await pass(0);
  expect(left()).toEqual([MINUTE_MS, MINUTE_MS - 20_000]);

  stopHolding({ areLost: true });
  await pass(10_000);
  moderator.act(start);
  await pass(0);

  expect(left()).toEqual([MINUTE_MS, MINUTE_MS]);
});

test("a small correction of the system clock moves no Timer, nor does a large one for a Player with a link", async () => {
  let corrected = 0;
  const { anna, pass, moderatorsTimer, annasTimer, correctAnna } = await tableWithTimer({
    clockOfModerator: (clock) => clockCorrectedBy(clock, () => corrected),
  });
  const notices = noticesOn(anna);
  corrected = 1_000;
  correctAnna(10 * MINUTE_MS);
  await pass(2_000);

  const left = 5 * MINUTE_MS - 2_000;
  expect([moderatorsTimer()?.left, annasTimer()?.left]).toEqual([left, left]);
  await pass(left);
  expect(notices).toEqual([comeBack]);
});

test("a Player is told at the right time when the Moderator has reloaded shortly before", async () => {
  const { room, storage, clock, moderator, pass, anna } = await tableWithTimer();
  const notices = noticesOn(anna);
  await pass(5 * MINUTE_MS - 20_000);
  moderator.close();

  const clockOfNewPage = { ...clock, steadyNow: () => clock.steadyNow() + 21_000 };
  moderatorOf(room.host(), storage, clockOfNewPage);
  await pass(19_999);
  expect(notices).toEqual([]);
  await pass(1);

  expect(notices).toEqual([comeBack]);
});

test("a Player is told once, though the time measured anew puts the end a bit later", async () => {
  const { moderator, pass, anna, annasTimer, holdTimes } = await tableWithTimer();
  beginFirstDay(moderator);
  moderator.act({ type: "startTimer", minutes: 1, message: "Come back" });
  const [{ id: seat }] = get(moderator.game).seats;
  const notices = noticesOn(anna);
  await pass(MINUTE_MS - 80);

  const passOnTimes = holdTimes();
  moderator.act({ type: "nominate", nominator: seat, nominee: seat });
  await pass(100);
  expect(notices).toEqual([comeBack]);
  passOnTimes();
  expect(annasTimer()?.left).toBe(30);
  await pass(MINUTE_MS);

  expect(notices).toEqual([comeBack, "gone"]);
});
