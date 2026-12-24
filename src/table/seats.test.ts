// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { emptyGame, emptySeat, type Game } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { giveSeat, seatPlayer } from "./seats";

function gameWith(...names: string[]): Game {
  return names.reduce(
    (game, playerName) => seatPlayer(game, { id: playerName.toLowerCase(), playerName }),
    emptyGame,
  );
}

function namesIn(game: Game): string[] {
  return game.seats.map((seat) => seat.playerName);
}

test("an admitted Player takes the next Seat clockwise", () => {
  const game = gameWith("Anna", "Ben", "Clara");

  expect(game.seats).toEqual([
    { id: "anna", playerName: "Anna" },
    { id: "ben", playerName: "Ben" },
    { id: "clara", playerName: "Clara" },
  ]);
});

test.each([
  { seat: "ben", direction: "clockwise", order: ["Anna", "Clara", "Ben", "David"] },
  { seat: "ben", direction: "counterclockwise", order: ["Ben", "Anna", "Clara", "David"] },
  { seat: "david", direction: "clockwise", order: ["David", "Ben", "Clara", "Anna"] },
  { seat: "anna", direction: "counterclockwise", order: ["David", "Ben", "Clara", "Anna"] },
] as const)("moving $seat $direction swaps it with its neighbour", ({ seat, direction, order }) => {
  const game = gameWith("Anna", "Ben", "Clara", "David");

  const moved = applyModeratorAction(game, { type: "moveSeat", seat, direction }, Math.random);

  expect(namesIn(moved)).toEqual(order);
});

test("a deleted Seat leaves the circle", () => {
  const game = gameWith("Anna", "Ben", "Clara");

  const changed = applyModeratorAction(game, { type: "deleteSeat", seat: "ben" }, Math.random);

  expect(namesIn(changed)).toEqual(["Anna", "Clara"]);
});

test("an action on a Seat that no longer exists changes nothing", () => {
  const game = gameWith("Anna", "Ben");

  const moveGone = { type: "moveSeat", seat: "gone", direction: "clockwise" } as const;
  const moved = applyModeratorAction(game, moveGone, Math.random);
  const deleted = applyModeratorAction(game, { type: "deleteSeat", seat: "gone" }, Math.random);

  expect(moved).toEqual(game);
  expect(deleted).toEqual(game);
});

test("each Seat added, given away or deleted counts, and neither a move nor a new game changes the count", () => {
  const act = (game: Game, action: ModeratorAction) =>
    applyModeratorAction(game, action, Math.random);
  const dora = emptySeat("dora", "Dora");
  const seated = seatPlayer(emptyGame, dora);
  const given = giveSeat(seated, "dora", "Emil");
  const deleted = act(given, { type: "deleteSeat", seat: "dora" });
  const moved = act(given, { type: "moveSeat", seat: "dora", direction: "clockwise" });
  const next = act(deleted, { type: "newGame" });

  const games = [emptyGame, seated, given, moved, deleted, next];
  expect(games.map(({ seatingNumber }) => seatingNumber)).toEqual([0, 1, 2, 2, 3, 3]);
});
