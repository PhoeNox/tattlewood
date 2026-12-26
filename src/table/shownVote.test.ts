// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import { emptyGame, type Game, type SeatId } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { applyPlayerAction } from "./playerAction";
import { shownVote } from "./shownVote";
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

function raised(game: Game, now: number, ...seats: SeatId[]): Game {
  const action = { type: "raiseHand", raised: true, attempt: game.voteAttempt } as const;
  return seats.reduce((current, seat) => applyPlayerAction(current, seat, action, now), game);
}

const nominate: ModeratorAction = { type: "nominate", nominator: "s1", nominee: "s2" };

/** The Pointer reaches Clara, Dora, Anna and Ben at 4, 5, 6 and 7 seconds. */
const startVote: ModeratorAction = { type: "startVote", pace: 1000, start: 0 };

/** From Anna on, clockwise. */
function votesAt(game: Game, now: number, weightOf?: (seat: SeatId) => number) {
  const { nomination, seats } = seenFrom(game, "s1", now);
  return seats.map(({ id }) => shownVote(nomination!, id, weightOf));
}

test("before a Vote and after it no disc shows one", () => {
  const entered = actions(dayOne(), nominate);
  const voting = raised(actions(entered, startVote), 0, "s3");
  const closed = actions(voting, { type: "closeVote" });

  expect(votesAt(entered, 0)).toEqual(Array(4).fill(undefined));
  expect(votesAt(closed, 0)).toEqual(Array(4).fill(undefined));
});

test("hands are shown until the Pointer locks them, then the running count or that there is none", () => {
  const voting = raised(actions(dayOne(), nominate, startVote), 0, "s3", "s1", "s2");

  expect(votesAt(voting, 3_999)).toEqual(["raised", "raised", "raised", "undecided"]);
  expect(votesAt(voting, 4_000)).toEqual(["raised", "raised", 1, "undecided"]);
  expect(votesAt(voting, 5_000)).toEqual(["raised", "raised", 1, "none"]);
  expect(votesAt(voting, 6_000)).toEqual([2, "raised", 1, "none"]);
  expect(votesAt(voting, 7_000)).toEqual([2, 3, 1, "none"]);
});

test("whoever knows the weights counts by them", () => {
  const voting = raised(actions(dayOne(), nominate, startVote), 0, "s3", "s4", "s1");
  const weights: Record<SeatId, number> = { s3: 2, s4: 0 };

  expect(votesAt(voting, 7_000, (seat) => weights[seat] ?? 1)).toEqual([3, "none", 2, 2]);
});

test("in a Vote all at once every hand stays open", () => {
  const { rulebook } = islandPair();
  const day = dayOne(votingAllAtOnce(rulebook));

  const voting = raised(actions(day, nominate, startVote), 0, "s3");

  expect(votesAt(voting, 60_000)).toEqual(["undecided", "undecided", "raised", "undecided"]);
});

test("a hand the Moderator gives to a Seat admitted during the Vote counts from the beginning", () => {
  const voting = raised(actions(dayOne(), nominate, startVote), 0, "s3");
  const admitted = ["Emil", "Frida"]
    .map((playerName, index) => ({ id: `s${index + 5}`, playerName }));
  const joined = { ...voting, seats: [...voting.seats, ...admitted] };
  const given = actions(joined, { type: "changeVote", nomination: 0, seat: "s5", raised: true });

  expect(votesAt(given, 0)).toEqual(["undecided", "undecided", "raised", "undecided", 1, "none"]);
  expect(votesAt(given, 4_000)).toEqual(["undecided", "undecided", 2, "undecided", 1, "none"]);
});

test("deleting a Seat during the Vote takes its hand out of the count and locks nobody early", () => {
  const voting = raised(actions(dayOne(), nominate, startVote), 0, "s3", "s4", "s1");

  const deleted = actions(voting, { type: "deleteSeat", seat: "s3" });

  // Anna, Ben and Dora
  expect(votesAt(deleted, 4_500)).toEqual(["raised", "undecided", "raised"]);
  expect(votesAt(deleted, 5_000)).toEqual(["raised", "undecided", 1]);
  expect(votesAt(deleted, 6_000)).toEqual([2, "undecided", 1]);
});
