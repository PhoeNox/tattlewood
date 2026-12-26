// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { JoinedRoom, PeerLink } from "../connection/room";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import {
  clockCorrectedBy, clockOffBy, clockWithEarlyTimers, clockWithLateTimers, everythingDelivered,
  fakeClock, passing,
} from "../shared/fakeClock.fixtures";
import type { SeatId } from "../table/game";
import type { ModeratorAction } from "../table/moderatorAction";
import { closedNominations } from "../table/nomination";
import { publicNomination } from "../table/nominationView";
import type { Countdown } from "../table/timetable";
import { QUESTION_LIMIT } from "./commonTime";
import { readModeratorMessage, readPlayerMessage, writeMessage } from "./messages";
import type { PlayerSession } from "./playerSession";
import {
  beginFirstDay, countingGames, countingViews, emptyGameStorage, emptyPlayerStorage, moderatorOf,
  playerOf, raise, seatEveryone,
} from "./sessions.fixtures";

/** Longer than any page needs to measure how far its clock is off. */
const SETTLE_MS = 5_000;

interface Setup {
  /** How long Clara's messages take one way. */
  readonly clarasDelay?: number;
  /** How far Anna's clock is ahead; it may drift. */
  readonly annaAhead?: () => number;
  readonly moderatorsTimersLateBy?: number;
  /** How far all system clocks were corrected since the pages were opened. */
  readonly corrected?: () => number;
  readonly votesAllAtOnce?: boolean;
}

/**
 * Ben is nominated, so the Pointer reaches Clara 4 seconds after the start of the vote, then Anna
 * after 5 and Ben after 6.
 */
async function tableOfThree({
  clarasDelay = 0,
  annaAhead = () => 0,
  moderatorsTimersLateBy = 0,
  corrected = () => 0,
  votesAllAtOnce = false,
}: Setup = {}) {
  const room = inMemoryRoom();
  const storage = emptyGameStorage();
  const annasStorage = emptyPlayerStorage();
  const clock = fakeClock();
  const correctedClock = clockCorrectedBy(clock, corrected);
  const annasClock = clockOffBy(correctedClock, annaAhead);
  const moderatorsClock = clockWithLateTimers(correctedClock, moderatorsTimersLateBy);
  const moderator = moderatorOf(room.host(), storage, moderatorsClock);
  const pass = passing(clock);
  /** How long Anna's next messages take, in either direction; none overtakes another. */
  const annasNextDelays: number[] = [];
  let annasLastArrival = 0;
  const join = (delay = 0) => room.joinSlowly((deliver) => clock.after(delay, deliver));
  const annasRoom = room.joinSlowly((deliver) => {
    const delay = annasNextDelays.shift() ?? 0;
    annasLastArrival = Math.max(annasLastArrival, clock.now() + delay);
    clock.after(annasLastArrival - clock.now(), deliver);
  });
  const bensRoom = join();
  const clarasRoom = join(clarasDelay);
  const anna = playerOf(annasRoom, "Anna", annasStorage, annasClock);
  const ben = playerOf(bensRoom, "Ben", undefined, correctedClock);
  const clara = playerOf(clarasRoom, "Clara", undefined, correctedClock);
  await pass(SETTLE_MS);
  const [annaSeat, benSeat, claraSeat] = seatEveryone(moderator);
  const names: Record<SeatId, string> = {
    [annaSeat]: "Anna", [benSeat]: "Ben", [claraSeat]: "Clara",
  };
  const { rulebook } = islandPair();
  const chosen = votesAllAtOnce ? votingAllAtOnce(rulebook) : rulebook;
  beginFirstDay(moderator, chosen);
  moderator.act({ type: "nominate", nominator: annaSeat, nominee: benSeat });
  await pass(SETTLE_MS);
  moderator.act({ type: "startVote", pace: 1000 });

  const pointerSeenBy = (player: PlayerSession) => {
    const at = get(player.view)?.nomination?.pointer?.at;
    return at && names[at];
  };
  const pointers = () => [anna, ben, clara].map(pointerSeenBy);
  const countdowns = () => {
    const players = [anna, ben, clara].map((player) => get(player.view)?.nomination);
    const moderators = publicNomination(get(moderator.game), get(moderator.tableTime));
    return [moderators, ...players].map((nomination) => nomination?.pointer?.countdown);
  };
  return {
    room, join, storage, clock, moderator, anna, annasStorage, annasClock, ben, clara, pass,
    pointers, pointerSeenBy, countdowns, annaSeat, claraSeat, annasNextDelays,
  };
}

/** When the vote began, by the clock that the Player's page draws the Pointer by. */
function voteStartSeenBy(player: PlayerSession) {
  return get(player.view)?.nomination?.timetable?.start;
}

test("everyone sees the Pointer at the same Seat however wrong their clock is, and it locks their button at once", async () => {
  const { clock, anna, ben, clara, pass, pointers } = await tableOfThree({
    clarasDelay: 100, annaAhead: () => 7_000,
  });
  await pass(3_990);
  expect(pointers()).toEqual(["Ben", "Ben", "Ben"]);
  expect(get(clara.view)?.ownHand).toBe("canRaise");

  clock.advance(10);
  expect(pointers()).toEqual(["Clara", "Clara", "Clara"]);
  expect(get(clara.view)?.ownHand).toBe("standsLowered");

  await pass(990);
  expect(pointers()).toEqual(["Clara", "Clara", "Clara"]);
  clock.advance(10);
  expect(pointers()).toEqual(["Anna", "Anna", "Anna"]);
  expect([anna, ben].map((player) => get(player.view)?.ownHand))
    .toEqual(["standsLowered", "canRaise"]);
});

test("everyone sees 3, 2, 1 and go change at the same time however wrong their clock is", async () => {
  const { clock, anna, annasClock, pass, countdowns } = await tableOfThree({
    clarasDelay: 100, annaAhead: () => 7_000,
  });
  const everyone = (countdown?: Countdown) => [countdown, countdown, countdown, countdown];
  await pass(990);
  expect(countdowns()).toEqual(everyone(3));
  expect(voteStartSeenBy(anna)).toBe(annasClock.steadyNow() - 990);

  clock.advance(10);
  expect(countdowns()).toEqual(everyone(2));
  clock.advance(1_000);
  expect(countdowns()).toEqual(everyone(1));
  clock.advance(1_000);
  expect(countdowns()).toEqual(everyone("go"));
  clock.advance(999);
  expect(countdowns()).toEqual(everyone("go"));
  clock.advance(1);
  expect(countdowns()).toEqual(everyone());
});

test("the countdown alone neither changes the game nor sends it to anyone", async () => {
  const { moderator, clock } = await tableOfThree();
  await everythingDelivered();
  let changes = 0;
  const stop = moderator.game.subscribe(() => (changes += 1));

  clock.advance(3_999);
  expect(changes).toBe(1);
  clock.advance(1);
  expect(changes).toBe(2);
  stop();
});

test("each lock stores the game and sends every Player a view exactly once, also when all timers fire a bit early", async () => {
  const room = inMemoryRoom();
  const clock = fakeClock();
  const earlyClock = clockWithEarlyTimers(clock);
  const { storage, kept } = countingGames(emptyGameStorage());
  const moderator = moderatorOf(room.host(), storage, earlyClock);
  const annasRoom = countingViews(room.join());
  const bensRoom = countingViews(room.join());
  const anna = playerOf(annasRoom.room, "Anna", undefined, earlyClock);
  playerOf(bensRoom.room, "Ben", undefined, earlyClock);
  const pass = passing(clock);
  await everythingDelivered();
  const [annaSeat, benSeat] = seatEveryone(moderator);
  beginFirstDay(moderator);
  moderator.act({ type: "nominate", nominator: annaSeat, nominee: benSeat });
  moderator.act({ type: "startVote", pace: 1000 });
  await pass(100.4);
  raise(anna, true);
  await everythingDelivered();
  const counts = () => [kept(), annasRoom.views(), bensRoom.views()];
  const before = counts();
  const since = () => counts().map((count, index) => count - before[index]);

  await pass(3_899.5);
  expect(since()).toEqual([0, 0, 0]);
  await pass(2);
  expect(since()).toEqual([1, 1, 1]);
  expect(get(anna.view)?.nomination?.votes).toBe(1);
  await pass(1_000);
  expect(since()).toEqual([2, 2, 2]);
  await pass(5_000);

  expect(since()).toEqual([3, 3, 3]);
  expect(get(anna.view)?.nomination?.state).toBe("closed");
});

test("a clock that drifts after connecting is measured again when a Nomination is entered", async () => {
  let ahead = 7_000;
  const { moderator, clock, pass, pointers, annaSeat, annasNextDelays } = await tableOfThree({
    annaAhead: () => ahead,
  });
  moderator.act({ type: "cancelNomination" });
  await pass(10);
  const tooLittleToBeSuspicious = 900;
  ahead += tooLittleToBeSuspicious;

  moderator.act({ type: "nominate", nominator: annaSeat, nominee: annaSeat });
  await pass(10);
  const newView = 0;
  const answerAfterTheFirstLock = [0, 4_500];
  annasNextDelays.push(newView, ...answerAfterTheFirstLock);
  moderator.act({ type: "startVote", pace: 1000 });

  await pass(3_990);
  expect(pointers()).toEqual(["Anna", "Anna", "Anna"]);
  clock.advance(10);
  expect(pointers()).toEqual(["Ben", "Ben", "Ben"]);
});

test("a clock that stood still between Nomination and vote is measured again during the countdown", async () => {
  let ahead = 0;
  const { moderator, clock, pass, pointers } = await tableOfThree({
    annaAhead: () => ahead,
  });
  moderator.act({ type: "abortVote" });
  await pass(SETTLE_MS);
  ahead = -20_000;

  moderator.act({ type: "startVote", pace: 1000 });

  await pass(3_990);
  expect(pointers()).toEqual(["Ben", "Ben", "Ben"]);
  clock.advance(10);
  expect(pointers()).toEqual(["Clara", "Clara", "Clara"]);
});

test.each([
  { sleeper: "the Player's device", annaAheadAfterwards: -20_000 },
  { sleeper: "the Moderator's computer", annaAheadAfterwards: 20_000 },
])("after $sleeper slept during the vote, the Pointer is right again as soon as a view arrives", async ({
  annaAheadAfterwards,
}) => {
  let ahead = 0;
  const { clock, anna, annasClock, pass, pointers, pointerSeenBy } = await tableOfThree({
    annaAhead: () => ahead,
  });
  await pass(3_500);
  ahead = annaAheadAfterwards;
  await pass(400);
  expect(pointerSeenBy(anna)).toBe("Ben");

  await pass(100);
  expect(pointers()).toEqual(["Clara", "Clara", "Clara"]);
  expect(voteStartSeenBy(anna)).toBe(annasClock.steadyNow() - 4_000);
  clock.advance(1_000);

  expect(pointers()).toEqual(["Anna", "Anna", "Anna"]);
  expect(get(anna.view)?.ownHand).toBe("standsLowered");
});

test.each([
  { sleeper: "the Player's device", annaAheadAfterwards: -1_150 },
  { sleeper: "the Moderator's computer", annaAheadAfterwards: 1_050 },
])("after $sleeper slept for just over a second, the Pointer is right again, also with a slow connection", async ({
  annaAheadAfterwards,
}) => {
  let ahead = 0;
  const { clock, pass, pointers, annasNextDelays } = await tableOfThree({
    annaAhead: () => ahead,
  });
  const everyMessage = Array<number>(100).fill(100);
  annasNextDelays.push(...everyMessage);
  await pass(3_500);
  ahead = annaAheadAfterwards;

  await pass(1_490);
  expect(pointers()).toEqual(["Clara", "Clara", "Clara"]);
  clock.advance(10);
  expect(pointers()).toEqual(["Anna", "Anna", "Anna"]);
});

test("a held-up answer that contradicts a fast one by a few milliseconds does not move the Pointer", async () => {
  const { anna, pass, pointerSeenBy, annasNextDelays } = await tableOfThree();
  const uneven = [30, 10];
  const heldUp = [5, 1_500];
  annasNextDelays.push(...uneven, ...uneven, ...uneven, ...uneven, ...heldUp);

  await pass(3_950);
  expect(annasNextDelays).toEqual([]);
  expect(pointerSeenBy(anna)).toBe("Ben");
  await pass(100);
  expect(pointerSeenBy(anna)).toBe("Clara");
});

test("messages held up for a while during the vote do not move the Pointer", async () => {
  const {
    anna, annasClock, ben, pass, pointerSeenBy, annasNextDelays,
  } = await tableOfThree();
  await pass(100);
  const view = 1_500;
  const slowAnswer = [0, 1_500];
  annasNextDelays.push(view, ...slowAnswer, ...slowAnswer);
  raise(ben, true);
  await pass(3_100);

  expect(annasNextDelays).toEqual([]);
  expect(voteStartSeenBy(anna)).toBe(annasClock.steadyNow() - 3_200);
  await pass(800);
  expect(pointerSeenBy(anna)).toBe("Clara");
});

test("a correction of the system clocks moves neither the Pointer nor the locks", async () => {
  let correction = 0;
  const { ben, clara, pass, pointers } = await tableOfThree({
    clarasDelay: 100, corrected: () => correction,
  });
  const whileClarasQuestionIsUnderWay = 150;
  await pass(whileClarasQuestionIsUnderWay);
  correction = -5_000;
  await pass(1_850);
  correction = 60_000;
  await pass(1_990);
  expect(pointers()).toEqual(["Ben", "Ben", "Ben"]);
  raise(clara, true);
  await pass(10);

  expect(pointers()).toEqual(["Clara", "Clara", "Clara"]);
  await pass(2_250);
  expect(get(ben.view)?.nomination).toMatchObject({ state: "closed", votes: 1 });
});

test("of several answers about the time, the one that returned fastest counts", async () => {
  const { moderator, clock, anna, pass, pointerSeenBy, annasNextDelays } = await tableOfThree();
  moderator.act({ type: "abortVote" });
  await pass(SETTLE_MS);
  const newView = 0;
  const slowAnswer = [0, 600];
  const fastAnswer = [0, 0];
  annasNextDelays.push(
    newView, ...slowAnswer, ...fastAnswer, ...slowAnswer, ...slowAnswer, ...slowAnswer,
  );

  moderator.act({ type: "startVote", pace: 1000 });

  await pass(3_999);
  expect(annasNextDelays).toEqual([]);
  expect(pointerSeenBy(anna)).toBe("Ben");
  clock.advance(1);
  expect(pointerSeenBy(anna)).toBe("Clara");
});

test.each([
  { arrival: "in time", clarasDelay: 200, votes: 1 },
  { arrival: "too late", clarasDelay: 300, votes: 0 },
])("a click just before the lock that takes $clarasDelay ms is $arrival, also with late timers, and the Pointer does not wait", async ({
  clarasDelay, votes,
}) => {
  const moderatorsTimersLateBy = 900;
  const { clock, ben, clara, pass, pointers } = await tableOfThree({
    clarasDelay, moderatorsTimersLateBy,
  });
  await pass(3_990);

  raise(clara, true);
  await pass(1_000);
  expect(pointers()).toEqual(["Clara", "Clara", "Clara"]);
  clock.advance(10);

  expect(pointers()).toEqual(["Anna", "Anna", "Anna"]);
  await pass(1_250 + moderatorsTimersLateBy);
  expect(get(ben.view)?.nomination).toMatchObject({ state: "closed", votes });
});

test("ending the Pointer early stops it, and the vote does not count", async () => {
  const { moderator, anna, clara, pass, pointers } = await tableOfThree();
  raise(clara, true);
  await pass(4_000);

  moderator.act({ type: "abortVote" });
  await pass(10_000);

  expect(pointers()).toEqual([undefined, undefined, undefined]);
  expect(get(anna.view)?.nomination).toMatchObject({ state: "entered", hands: [] });
});

test("a Pointer running when the Moderator leaves the Room keeps no game", async () => {
  const { storage, moderator, pass } = await tableOfThree();

  moderator.leave();
  await pass(10_000);

  expect(storage.game()).toBeUndefined();
});

test("opening the Moderator's page again aborts a running vote in turn, and the Nomination stands", async () => {
  const { room, storage, clock, moderator, anna, clara, pass, pointers } = await tableOfThree();
  raise(clara, true);
  await pass(4_000);

  moderator.close();
  moderatorOf(room.host(), storage, clock);
  await pass(10_000);

  expect(pointers()).toEqual([undefined, undefined, undefined]);
  expect(get(anna.view)).toMatchObject({
    ownHand: "canRaise", nomination: { state: "entered", nomineeName: "Ben", hands: [] },
  });
});

test("opening the Moderator's page again leaves a vote taken all at once open", async () => {
  const { room, storage, clock, moderator, anna, clara, claraSeat, pass } = await tableOfThree({
    votesAllAtOnce: true,
  });
  raise(clara, true);
  await pass(10);

  moderator.close();
  moderatorOf(room.host(), storage, clock);
  await pass(10_000);

  expect(get(anna.view)).toMatchObject({
    ownHand: "canRaise", nomination: { state: "voting", hands: [claraSeat], votes: 1 },
  });
});

test("the vote goes on without a Player who loses the connection, and one who returns in time can still vote", async () => {
  const table = await tableOfThree({ annaAhead: () => 7_000 });
  const { join, anna, annasStorage, annasClock, ben, clara, pass, pointerSeenBy } = table;
  raise(clara, true);
  raise(anna, true);
  await pass(3_000);
  clara.close();
  anna.close();
  await pass(1_500);

  const returned = playerOf(join(), "Anna", annasStorage, annasClock);
  const seen = new Set<string | undefined>();
  returned.view.subscribe((view) => {
    if (view !== undefined) seen.add(pointerSeenBy(returned));
  });
  await pass(10);
  expect([...seen]).toEqual(["Clara"]);
  expect(get(returned.view)?.ownHand).toBe("canLower");

  raise(returned, false);
  await pass(1_750);
  expect(get(ben.view)?.nomination).toMatchObject({
    state: "closed", hands: [table.claraSeat], votes: 1,
  });
});

test("the Pointer goes to the right Seat as soon as the time is measured better", async () => {
  const { room, clock, anna, annasStorage, pass, pointerSeenBy } = await tableOfThree();
  anna.close();
  await pass(4_500);
  const firstQuestionAndHello = [0, 0];
  const slowUntil = clock.now() + 600;
  const slowAnswerRoom = room.joinSlowly((deliver) => {
    const delay = firstQuestionAndHello.shift() ?? Math.max(0, slowUntil - clock.now());
    clock.after(delay, deliver);
  });

  const returned = playerOf(slowAnswerRoom, "Anna", annasStorage, clock);
  await pass(599);
  expect(get(returned.view)).toBeUndefined();
  await pass(1);

  expect(pointerSeenBy(returned)).toBe("Anna");
});

test.each<{ change: string; action: (seat: SeatId) => ModeratorAction }>([
  { change: "cancels the Nomination", action: () => ({ type: "cancelNomination" }) },
  { change: "enters a death", action: (seat) => ({ type: "changeLife", seat, life: "dead" }) },
])("a vote whose time is over counts as it stood by then, also when the Moderator $change before a late timer", async ({ action }) => {
  const { moderator, clara, claraSeat, pass } = await tableOfThree({ moderatorsTimersLateBy: 900 });
  raise(clara, true);
  await pass(6_250);
  const change = action(claraSeat);

  moderator.act(change);

  const closed = closedNominations(get(moderator.game));
  expect(closed).toMatchObject([{ votes: 1, needed: 2, hands: [{ playerName: "Clara" }] }]);
});

test("a Player who returns after the end of the vote sees it closed, although the timer is late", async () => {
  const { join, anna, annasStorage, annasClock, pass } = await tableOfThree({
    moderatorsTimersLateBy: 900,
  });
  anna.close();
  await pass(6_250);

  const returned = playerOf(join(), "Anna", annasStorage, annasClock);
  await pass(10);

  expect(get(returned.view)?.nomination?.state).toBe("closed");
});

test("one connection gets only so many answers about the time in a period, also before its admission", async () => {
  const room = inMemoryRoom();
  const clock = fakeClock();
  moderatorOf(room.host(), undefined, clock);
  const asking = async () => {
    const link = await room.join().connect();
    let answers = 0;
    link.onMessage((text) => {
      if (readModeratorMessage(text)?.type === "time") answers += 1;
    });
    const ask = async (times: number) => {
      for (let asked = 0; asked < times; asked += 1) {
        link.send(writeMessage({ type: "askTime", askedAt: 0 }));
      }
      await everythingDelivered();
      return answers;
    };
    return ask;
  };
  const flooding = await asking();
  const other = await asking();

  expect(await flooding(3 * QUESTION_LIMIT.uses)).toBe(QUESTION_LIMIT.uses);
  expect(await other(1)).toBe(1);

  clock.advance(QUESTION_LIMIT.milliseconds);
  expect(await flooding(1)).toBe(QUESTION_LIMIT.uses + 1);
});

/** The questions about the time get lost until the test lets them through. */
function losingTimeQuestions(room: JoinedRoom) {
  let areLost = true;
  const connect = async () => {
    const link = await room.connect();
    const send: PeerLink["send"] = (text) => {
      if (!areLost || readPlayerMessage(text)?.type !== "askTime") link.send(text);
    };
    return { ...link, send };
  };
  return { room: { ...room, connect }, letThrough: () => (areLost = false) };
}

test("a page whose questions about the time stayed unanswered measures it with its next round", async () => {
  const room = inMemoryRoom();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), undefined, clock);
  const line = losingTimeQuestions(room.join());
  const annasClock = clockOffBy(clock, () => 7_000);
  const anna = playerOf(line.room, "Anna", undefined, annasClock);
  await everythingDelivered();
  const [seat] = seatEveryone(moderator);
  beginFirstDay(moderator);
  moderator.act({ type: "nominate", nominator: seat, nominee: seat });
  moderator.act({ type: "startVote", pace: 1000 });
  await everythingDelivered();
  expect(voteStartSeenBy(anna)).toBe(clock.steadyNow());

  line.letThrough();
  moderator.act({ type: "abortVote" });
  moderator.act({ type: "startVote", pace: 1000 });
  await everythingDelivered();

  expect(voteStartSeenBy(anna)).toBe(annasClock.steadyNow());
});
