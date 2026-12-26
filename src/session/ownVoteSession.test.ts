// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import { everythingDelivered, fakeClock, passing } from "../shared/fakeClock.fixtures";
import type { SeatId } from "../table/game";
import type { ModeratorAction } from "../table/moderatorAction";
import { cuttable } from "./mediaTable.fixtures";
import type { PlayerSession } from "./playerSession";
import type { TableAction } from "./roomGame";
import { ACTION_LIMIT } from "./seatActions";
import { LATE_NOTE_MS } from "./seenTable";
import {
  beginFirstDay, castVote, hasVoted, moderatorOf, moveHand, playerOf, seatEveryone,
} from "./sessions.fixtures";

const DELAY_MS = 400;

/** Anna's messages take a while in both directions, Ben's arrive at once; Ben is nominated. */
async function tableWithSlowAnna() {
  const room = inMemoryRoom();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), undefined, clock);
  const slowRoom = room.joinSlowly((deliver) => clock.after(DELAY_MS, deliver));
  const line = cuttable(slowRoom);
  const anna = playerOf(line.room, "Anna", undefined, clock);
  const pass = passing(clock);
  await pass(DELAY_MS);
  seatEveryone(moderator);
  const ben = playerOf(room.join(), "Ben", undefined, clock);
  await everythingDelivered();
  const [annaSeat, benSeat] = seatEveryone(moderator);
  beginFirstDay(moderator);
  moderator.act({ type: "nominate", nominator: benSeat, nominee: benSeat });
  await pass(DELAY_MS);
  return { moderator, line, anna, ben, annaSeat, benSeat, pass };
}

/** Leaves everyone all the time a test takes. */
const startSlowVote = { type: "startVote", pace: 60_000 } as const;

/** Every change of the own vote as the Player sees it, from now on. */
function votesSeenBy(player: PlayerSession) {
  const seen: (boolean | undefined)[] = [];
  player.view.subscribe(() => {
    const isRaised = hasVoted(player);
    if (seen.at(-1) !== isRaised) seen.push(isRaised);
  });
  return seen;
}

test("the own vote follows the click at once, and the count follows with the view of the Moderator", async () => {
  const room = inMemoryRoom();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), undefined, clock);
  const anna = playerOf(room.join(), "Anna");
  await everythingDelivered();
  const [seat] = seatEveryone(moderator);
  const allAtOnce = votingAllAtOnce(islandPair().rulebook);
  beginFirstDay(moderator, allAtOnce);
  moderator.act({ type: "nominate", nominator: seat, nominee: seat });
  moderator.act({ type: "startVote", pace: 1000 });
  await everythingDelivered();

  castVote(anna, true);

  expect(get(anna.view)).toMatchObject({
    ownVote: "canLower", nomination: { hands: [seat], votes: 0 },
  });
  await everythingDelivered();
  expect(get(anna.view)).toMatchObject({
    ownVote: "canLower", nomination: { hands: [seat], votes: 1 },
  });
});

test("every quick change of mind counts, and no view sent before it arrived sets the hand back", async () => {
  const { moderator, anna, ben, annaSeat, benSeat, pass } = await tableWithSlowAnna();
  moderator.act(startSlowVote);
  await pass(DELAY_MS);
  const seen = votesSeenBy(anna);

  castVote(anna, true);
  castVote(ben, true);
  await pass(DELAY_MS);
  expect(get(ben.view)?.nomination?.hands).toEqual([benSeat, annaSeat]);
  expect(get(anna.view)?.nomination?.hands).toEqual([benSeat, annaSeat]);
  castVote(anna, false);
  await pass(DELAY_MS);
  castVote(anna, true);
  castVote(anna, false);
  await pass(2 * DELAY_MS);

  expect(seen).toEqual([false, true, false, true, false]);
  expect(get(anna.clickCameTooLate)).toBe(false);
  expect(get(moderator.game).nominations[0].votes).toContainEqual(
    { seat: annaSeat, raised: false, weight: 1 },
  );
});

test("a click that came too late sets the hand back, and only its Player is told for a while", async () => {
  const { moderator, anna, ben, annaSeat, pass } = await tableWithSlowAnna();
  moderator.act({ type: "startVote", pace: 1000 });
  await pass(3990);

  castVote(anna, true);
  await pass(DELAY_MS + 200);
  expect(get(ben.view)?.nomination?.pointer?.at).toBe(annaSeat);
  expect(get(anna.view)?.nomination?.pointer?.at).toBe(annaSeat);
  expect(hasVoted(anna)).toBe(true);
  expect(get(anna.clickCameTooLate)).toBe(false);

  await pass(DELAY_MS - 200);
  expect(hasVoted(anna)).toBe(false);
  expect(get(anna.view)?.ownVote).toBe("standsLowered");
  expect(get(anna.clickCameTooLate)).toBe(true);
  expect(get(ben.clickCameTooLate)).toBe(false);

  await pass(LATE_NOTE_MS);
  expect(get(anna.clickCameTooLate)).toBe(false);
});

test("the next click takes the note about a late one away, and a new note stays its full time", async () => {
  const { moderator, anna, pass } = await tableWithSlowAnna();
  moderator.act({ type: "startVote", pace: 1000 });
  moderator.act({ type: "closeVote" });
  castVote(anna, true);
  await pass(2 * DELAY_MS);
  expect(get(anna.clickCameTooLate)).toBe(true);

  castVote(anna, false);
  expect(get(anna.clickCameTooLate)).toBe(false);
  castVote(anna, true);
  await pass(2 * DELAY_MS);
  expect(get(anna.clickCameTooLate)).toBe(true);

  await pass(LATE_NOTE_MS - 1);
  expect(get(anna.clickCameTooLate)).toBe(true);
  await pass(1);
  expect(get(anna.clickCameTooLate)).toBe(false);
});

test.each<{ change: string; actions: (seat: SeatId) => ModeratorAction[] }>([
  { change: "the vote is aborted", actions: () => [{ type: "abortVote" }] },
  {
    change: "a new Nomination begins",
    actions: (seat) => [
      { type: "closeVote" }, { type: "nominate", nominator: seat, nominee: seat },
    ],
  },
])("the note about a late click goes as soon as $change", async ({ actions }) => {
  const { moderator, anna, benSeat, pass } = await tableWithSlowAnna();
  moderator.act({ type: "startVote", pace: 1000 });
  await pass(4000);
  castVote(anna, true);
  await pass(2 * DELAY_MS);
  expect(get(anna.clickCameTooLate)).toBe(true);

  actions(benSeat).forEach(moderator.act);
  await pass(DELAY_MS);

  expect(get(anna.view)?.nomination?.state).toBe("entered");
  expect(get(anna.clickCameTooLate)).toBe(false);
});

test("the note goes with a view sent before the lock, also when it arrives after the lock", async () => {
  const { moderator, anna, ben, pass } = await tableWithSlowAnna();
  moderator.act({ type: "startVote", pace: 1000 });
  await pass(DELAY_MS);
  for (let click = 0; click < ACTION_LIMIT.uses; click += 1) castVote(anna, click % 2 === 0);
  castVote(anna, true);
  await pass(DELAY_MS);
  await pass(ACTION_LIMIT.milliseconds + DELAY_MS);
  expect(get(anna.clickCameTooLate)).toBe(true);

  await pass(600);
  expect(get(anna.view)?.ownVote).toBe("canRaise");
  castVote(ben, true);
  await pass(DELAY_MS);

  expect(get(anna.view)?.ownVote).toBe("standsLowered");
  expect(get(anna.clickCameTooLate)).toBe(false);
});

test.each<{ change: string; actions: (seat: SeatId) => TableAction[] }>([
  { change: "the vote is aborted", actions: () => [{ type: "abortVote" }] },
  {
    change: "the vote is aborted and started again",
    actions: () => [{ type: "abortVote" }, { type: "startVote", pace: 1000 }],
  },
  {
    change: "a new Nomination begins",
    actions: (seat) => [{ type: "nominate", nominator: seat, nominee: seat }],
  },
  {
    change: "the Nomination is cancelled and another one begins",
    actions: (seat) => [
      { type: "cancelNomination" }, { type: "nominate", nominator: seat, nominee: seat },
    ],
  },
])("a click under way when $change does not raise the hand there", async ({ actions }) => {
  const { moderator, anna, ben, benSeat, pass } = await tableWithSlowAnna();
  moderator.act({ type: "startVote", pace: 1000 });
  await pass(DELAY_MS);
  const seen = votesSeenBy(anna);

  castVote(anna, true);
  await pass(10);
  actions(benSeat).forEach(moderator.act);
  await pass(DELAY_MS);
  expect(get(moderator.game).nominations[0].votes).toEqual([]);
  expect(get(ben.view)?.nomination?.hands).toEqual([]);
  expect(hasVoted(anna)).toBe(false);
  await pass(2 * DELAY_MS);

  const upAndDown = [false, true];
  expect(seen.slice(0, 2)).toEqual(upAndDown);
  expect(seen.slice(2)).not.toContain(true);
  expect(get(anna.clickCameTooLate)).toBe(false);
});

test("a Hand to speak that is under way when the vote starts goes down again, is no vote and is not called late", async () => {
  const { moderator, anna, ben, annaSeat, pass } = await tableWithSlowAnna();

  moveHand(anna, true);
  expect(get(anna.view)?.raisedHands).toEqual([annaSeat]);
  moderator.act(startSlowVote);
  await pass(2 * DELAY_MS);

  for (const player of [anna, ben]) {
    expect(get(player.view)).toMatchObject({
      raisedHands: [], nomination: { state: "voting", hands: [], votes: 0 },
    });
  }
  expect(get(anna.clickCameTooLate)).toBe(false);
});

test("a click under way when the connection breaks is dropped, and after the return the hand is as the Moderator has it", async () => {
  const { moderator, line, anna, ben, benSeat, annaSeat, pass } = await tableWithSlowAnna();
  moderator.act(startSlowVote);
  await pass(DELAY_MS);

  castVote(anna, true);
  await pass(DELAY_MS);
  line.cut();
  await everythingDelivered();
  castVote(anna, true);
  expect(hasVoted(anna)).toBe(false);

  line.letThrough();
  await everythingDelivered();
  await pass(2 * DELAY_MS);
  expect(hasVoted(anna)).toBe(true);

  castVote(anna, false);
  line.cut();
  line.letThrough();
  await everythingDelivered();
  await pass(2 * DELAY_MS);
  expect(hasVoted(anna)).toBe(true);
  expect(get(anna.clickCameTooLate)).toBe(false);
  castVote(ben, true);
  await everythingDelivered();
  expect(get(ben.view)?.nomination?.hands).toEqual([annaSeat, benSeat]);
});
