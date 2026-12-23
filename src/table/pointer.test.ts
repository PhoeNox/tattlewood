// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import { emptyGame, type Game, type SeatId } from "./game";
import { historyOf } from "./history";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { abortVoteInTurn, closeVoteInTime } from "./nomination";
import { applyPlayerAction } from "./playerAction";
import { viewFor } from "./playerView";
import { seenFrom } from "./viewAt.fixtures";

function dayOne(rulebook = islandPair().rulebook): Game {
  const seats = ["Anna", "Ben", "Clara", "Dora"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  return actions(
    { ...emptyGame, seats },
    { type: "chooseGame", rulebook, roleSet: islandPair().roleSet },
    { type: "showRoles" },
    { type: "nextPhase" },
  );
}

function actions(game: Game, ...steps: ModeratorAction[]): Game {
  return steps.reduce((current, step) => applyModeratorAction(current, step, Math.random), game);
}

function hands(game: Game, raised: boolean, now: number, ...seats: SeatId[]): Game {
  const action = { type: "raiseHand", raised, attempt: game.voteAttempt } as const;
  return seats.reduce((current, seat) => applyPlayerAction(current, seat, action, now), game);
}

const nominate: ModeratorAction = { type: "nominate", nominator: "s1", nominee: "s2" };

/**
 * Clara, Dora, Anna and Ben are locked at 15, 17, 19 and 21 seconds: after 3 seconds of countdown
 * from the start and then 2 seconds for each.
 */
const startVote: ModeratorAction = { type: "startVote", pace: 2000, start: 10_000 };

function voting(): Game {
  return actions(dayOne(), nominate, startVote);
}

function pointersAt(game: Game, ...times: number[]) {
  return times.map((now) => viewFor(game, "s1", now).nomination?.pointer);
}

test("the Pointer rests on the nominated Seat, then goes clockwise at its pace and ends at it", () => {
  const pointers = pointersAt(voting(), 13_000, 14_999, 15_000, 16_999, 17_000, 19_000, 21_000);

  expect(pointers).toEqual([
    { at: "s2", countdown: "go" }, { at: "s2", countdown: "go" },
    { at: "s3" }, { at: "s3" }, { at: "s4" }, { at: "s1" }, { at: "s2" },
  ]);
});

test("3, 2 and 1 last a second each, and a page whose clock is slightly behind begins with 3", () => {
  const pointers = pointersAt(voting(), 9_990, 10_000, 10_999, 11_000, 12_000, 12_999, 13_000);

  expect(pointers.map((pointer) => pointer?.countdown)).toEqual([3, 3, 3, 2, 1, 1, "go"]);
});

test("the nominated Seat is not locked while the Pointer rests on it before the first Seat", () => {
  expect(seenFrom(voting(), "s2", 14_999)).toMatchObject({
    ownHand: "canRaise", nomination: { pointer: { at: "s2" } },
  });
});

test("the vote closes and counts 250 ms after the nominated Seat is locked", () => {
  const raised = hands(voting(), true, 14_000, "s3", "s1");

  const open = closeVoteInTime(raised, 21_249);
  const closed = closeVoteInTime(raised, 21_250);

  expect(viewFor(open, "s1", 21_249).nomination?.state).toBe("voting");
  const { nomination } = viewFor(closed, "s1", 21_250);
  expect(nomination).toMatchObject({ state: "closed", votes: 2 });
  expect(nomination?.pointer).toBeUndefined();
  expect(closed.nominations[0].livingAtClose).toBe(4);
});

test("the button locks with the Seat, but a hand still counts when it arrives up to 250 ms later", () => {
  const raised = hands(voting(), true, 14_000, "s3");
  const ownHands = [16_999, 17_000].map((now) => seenFrom(raised, "s4", now).ownHand);
  expect(ownHands).toEqual(["canRaise", "standsLowered"]);

  const late = hands(raised, true, 17_250, "s4");
  const tooLate = hands(late, false, 17_251, "s3", "s4");
  const corrected = actions(tooLate, {
    type: "changeVote", nomination: 0, seat: "s3", raised: false,
  });

  expect(viewFor(tooLate, "s1", 17_251).nomination)
    .toMatchObject({ hands: ["s3", "s4"], votes: 2 });
  expect(viewFor(corrected, "s1", 17_251).nomination).toMatchObject({ hands: ["s4"], votes: 1 });
});

test("ending the Pointer early aborts the vote, and the Nomination stands", () => {
  const raised = hands(voting(), true, 14_000, "s3", "s4");

  const aborted = actions(raised, { type: "abortVote" });

  expect(seenFrom(aborted, "s3", 17_000)).toMatchObject({
    ownHand: "canRaise", nomination: { state: "entered", hands: [], votes: 0 },
  });
  expect(closeVoteInTime(aborted, 30_000)).toBe(aborted);
  const listed = historyOf(aborted).flatMap(({ events }) => events);
  expect(listed.filter((event) => event.type === "nominated")).toEqual([]);
  const restarted = actions(aborted, { type: "startVote", pace: 1000, start: 30_000 });
  expect(pointersAt(restarted, 33_999, 34_000))
    .toEqual([{ at: "s2", countdown: "go" }, { at: "s3" }]);
});

test("the count grows as the Pointer reaches the raised hands, also those raised before", () => {
  const entered = actions(dayOne(), nominate);
  const started = actions(hands(entered, true, 9_000, "s3", "s1"), startVote);

  const nominations = [10_000, 15_000, 17_000, 19_000].map(
    (now) => viewFor(started, "s1", now).nomination!,
  );

  expect(nominations.map(({ hands }) => hands)).toEqual(Array(4).fill(["s3", "s1"]));
  expect(nominations.map(({ votes }) => votes)).toEqual([0, 1, 1, 2]);
});

test("a Seat admitted during the vote cannot vote in it, but the Moderator can give it a vote", () => {
  const started = voting();
  const admitted = { ...started, seats: [...started.seats, { id: "s5", playerName: "Emil" }] };

  const tried = hands(admitted, true, 14_000, "s5");
  const given = actions(tried, { type: "changeVote", nomination: 0, seat: "s5", raised: true });
  const lowered = hands(given, false, 14_000, "s5");

  expect(seenFrom(admitted, "s5", 14_000).ownHand).toBe("cannotVote");
  expect(viewFor(tried, "s1", 14_000).nomination?.hands).toEqual([]);
  expect(seenFrom(lowered, "s5", 14_000).ownHand).toBe("standsRaised");
  expect(viewFor(lowered, "s1", 14_000).nomination).toMatchObject({ hands: ["s5"], votes: 1 });
});

test("the time of a deleted Seat passes, while the Pointer rests on the Seat before it", () => {
  const started = voting();
  const admitted = { ...started, seats: [...started.seats, { id: "s5", playerName: "Emil" }] };

  const deleted = actions(admitted, { type: "deleteSeat", seat: "s4" });
  const firstDeleted = actions(started, { type: "deleteSeat", seat: "s3" });
  const nomineeDeleted = actions(started, { type: "deleteSeat", seat: "s2" });

  expect(pointersAt(deleted, 17_000, 18_999, 19_000, 21_000)).toEqual([
    { at: "s3" }, { at: "s3" }, { at: "s1" }, { at: "s2" },
  ]);
  expect(closeVoteInTime(deleted, 21_249)).toBe(deleted);
  expect(pointersAt(firstDeleted, 16_999, 17_000))
    .toEqual([{ at: "s2", countdown: "go" }, { at: "s4" }]);
  expect(pointersAt(nomineeDeleted, 14_999, 21_000))
    .toEqual([{ at: "s1", countdown: "go" }, { at: "s1" }]);
});

test("a vote all at once has no Pointer, does not end by itself and is not aborted with one in turn", () => {
  const allAtOnce = votingAllAtOnce(islandPair().rulebook);
  const game = actions(dayOne(allAtOnce), nominate, startVote);

  const raised = hands(game, true, 60_000, "s3");

  const { nomination } = viewFor(raised, "s1", 60_000);
  expect(nomination).toMatchObject({ state: "voting", votes: 1 });
  expect(nomination?.pointer).toBeUndefined();
  expect(closeVoteInTime(raised, 60_000)).toBe(raised);
  expect(abortVoteInTurn(raised)).toBe(raised);
});
