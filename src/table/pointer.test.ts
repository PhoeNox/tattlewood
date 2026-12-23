// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import { emptyGame, type Game, type SeatId } from "./game";
import { historyOf } from "./history";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { movePointer } from "./nomination";
import { applyPlayerAction } from "./playerAction";
import { viewFor } from "./playerView";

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

function hands(game: Game, raised: boolean, ...seats: SeatId[]): Game {
  return seats.reduce(
    (current, seat) => applyPlayerAction(current, seat, { type: "raiseHand", raised }),
    game,
  );
}

function moved(game: Game, times: number): Game {
  return Array.from({ length: times }).reduce<Game>((current) => movePointer(current), game);
}

function voting(): Game {
  return actions(
    dayOne(),
    { type: "nominate", nominator: "s1", nominee: "s2" },
    { type: "startVote", pace: 2000 },
  );
}

test("the pointer starts after the nominated Seat, goes clockwise and ends at it", () => {
  const started = voting();

  const pointers = [0, 1, 2, 3, 4].map(
    (times) => viewFor(moved(started, times), "s1").nomination?.pointer,
  );

  expect(pointers).toEqual([
    {},
    { at: "s3" },
    { at: "s4" },
    { at: "s1" },
    { at: "s2" },
  ]);
  expect(moved(started, 4).nominations?.[0].state).toBe("voting");
});

test("after the nominated Seat the vote closes and counts", () => {
  const raised = hands(voting(), true, "s3", "s1");

  const closed = moved(raised, 5);

  expect(viewFor(closed, "s1").nomination).toMatchObject({ state: "closed", votes: 2 });
  expect(viewFor(closed, "s1").nomination?.pointer).toBeUndefined();
  expect(closed.nominations?.[0].livingAtClose).toBe(4);
});

test("a Player changes their hand until the pointer reaches their Seat, the Moderator after", () => {
  const raised = hands(voting(), true, "s3", "s4");
  const lowered = hands(raised, false, "s4");
  const reached = moved(lowered, 2);

  const tooLate = hands(hands(reached, false, "s3"), true, "s4", "s1");
  const corrected = actions(tooLate, {
    type: "changeVote",
    nomination: 0,
    seat: "s4",
    raised: true,
  });

  expect(viewFor(tooLate, "s1").nomination?.hands).toEqual(["s3", "s1"]);
  expect(viewFor(corrected, "s1").nomination?.hands).toEqual(["s3", "s4", "s1"]);
});

test("ending the pointer early aborts the vote, and the nomination stands", () => {
  const reached = moved(hands(voting(), true, "s3", "s4"), 2);

  const aborted = actions(reached, { type: "abortVote" });

  expect(aborted.nominations).toMatchObject([
    { nominator: "s1", nominee: "s2", state: "entered", votes: [], pointer: undefined },
  ]);
  expect(movePointer(aborted)).toBe(aborted);
  const listed = historyOf(aborted).flatMap(({ events }) => events);
  expect(listed.filter((event) => event.type === "nominated")).toEqual([]);
  const restarted = actions(aborted, { type: "startVote", pace: 1000 });
  expect(viewFor(moved(restarted, 1), "s1").nomination?.pointer).toEqual({ at: "s3" });
});

test("the count grows as the pointer reaches the raised hands, also those raised before", () => {
  const entered = actions(dayOne(), { type: "nominate", nominator: "s1", nominee: "s2" });
  const started = actions(hands(entered, true, "s3", "s1"), { type: "startVote", pace: 2000 });

  const nominations = [0, 1, 2, 3].map(
    (times) => viewFor(moved(started, times), "s1").nomination!,
  );

  expect(nominations.map(({ hands }) => hands)).toEqual(Array(4).fill(["s3", "s1"]));
  expect(nominations.map(({ votes }) => votes)).toEqual([0, 1, 1, 2]);
});

test("a Seat admitted during the vote cannot vote in it, but the Moderator can give it a vote", () => {
  const started = voting();
  const admitted = { ...started, seats: [...started.seats, { id: "s5", playerName: "Emil" }] };

  const tried = hands(admitted, true, "s5");
  const given = actions(tried, { type: "changeVote", nomination: 0, seat: "s5", raised: true });
  const lowered = hands(given, false, "s5");

  expect(viewFor(admitted, "s5").ownHand).toBe("cannotVote");
  expect(viewFor(tried, "s1").nomination?.hands).toEqual([]);
  expect(viewFor(lowered, "s5").ownHand).toBe("standsRaised");
  expect(viewFor(lowered, "s1").nomination).toMatchObject({ hands: ["s5"], votes: 1 });
});

test("a Seat admitted during the vote is left out, and a deleted one is skipped", () => {
  const started = moved(voting(), 1);
  const admitted = { ...started, seats: [...started.seats, { id: "s5", playerName: "Emil" }] };

  const deleted = actions(admitted, { type: "deleteSeat", seat: "s4" });

  const pointers = [1, 2].map((times) => viewFor(moved(deleted, times), "s1").nomination?.pointer);
  expect(pointers).toEqual([
    { at: "s1" },
    { at: "s2" },
  ]);
  expect(moved(deleted, 3).nominations?.[0].state).toBe("closed");
});

test("a vote all at once has no pointer", () => {
  const allAtOnce = votingAllAtOnce(islandPair().rulebook);
  const game = actions(
    dayOne(allAtOnce),
    { type: "nominate", nominator: "s1", nominee: "s2" },
    { type: "startVote", pace: 2000 },
  );

  expect(viewFor(game, "s1").nomination?.pointer).toBeUndefined();
  expect(movePointer(game)).toBe(game);
});
