// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import { applyModeratorAction } from "./moderatorAction";
import { areCamerasHidden, type Phase } from "./phase";
import { viewFor } from "./playerView";
import { phaseThatCounts } from "./stage";

function chosen(startsWith: "day" | "night"): Game {
  const { rulebook, roleSet } = islandPair();
  const seats = [{ id: "s1", playerName: "Anna", trueRole: "tide-reader", team: "islanders" }];
  const game = { ...emptyGame, seats };
  const content = { rulebook: { ...rulebook, startsWith }, roleSet };
  return applyModeratorAction(game, { type: "chooseGame", ...content }, Math.random);
}

function phasesFrom(game: Game, count: number): Phase[] {
  const phases: Phase[] = [];
  let current = game;
  for (let step = 0; step < count; step++) {
    phases.push(current.phase!);
    current = applyModeratorAction(current, { type: "nextPhase" }, Math.random);
  }
  return phases;
}

test("a game that starts by night counts each night and the day after it", () => {
  expect(phasesFrom(chosen("night"), 4)).toEqual([
    { kind: "night", number: 1 },
    { kind: "day", number: 1 },
    { kind: "night", number: 2 },
    { kind: "day", number: 2 },
  ]);
});

test("a game that starts by day counts each day and the night after it", () => {
  expect(phasesFrom(chosen("day"), 4)).toEqual([
    { kind: "day", number: 1 },
    { kind: "night", number: 1 },
    { kind: "day", number: 2 },
    { kind: "night", number: 2 },
  ]);
});

test("switching the phase shows each Player the phase and nothing else", () => {
  const shown = applyModeratorAction(chosen("night"), { type: "showRoles" }, Math.random);
  const ticked = applyModeratorAction(
      shown, { type: "tickNightEntry", entry: 1, ticked: true }, Math.random);

  const switched = applyModeratorAction(ticked, { type: "nextPhase" }, Math.random);

  expect(viewFor(ticked, "s1").phase).toEqual({ kind: "night", number: 1 });
  expect(viewFor(switched, "s1")).toEqual({
    ...viewFor(ticked, "s1"),
    phase: { kind: "day", number: 1 },
  });
});

test("a phase counts for the Moderator and the Players only once the Roles are shown", () => {
  const hidden = chosen("night");
  const night = applyModeratorAction(hidden, { type: "showRoles" }, Math.random);
  const day = applyModeratorAction(night, { type: "nextPhase" }, Math.random);
  const newGame = applyModeratorAction(day, { type: "newGame" }, Math.random);
  const games = [hidden, night, day, newGame];

  const forModerator = games.map(phaseThatCounts);
  const forPlayer = games.map((game) => viewFor(game, "s1").phase);

  const expected = [
    undefined, { kind: "night", number: 1 }, { kind: "day", number: 1 }, undefined,
  ];
  expect(forModerator).toEqual(expected);
  expect(forPlayer).toEqual(expected);
});

test.each([
  { phase: undefined, winner: undefined, hidden: false },
  { phase: { kind: "day", number: 1 }, winner: undefined, hidden: false },
  { phase: { kind: "night", number: 1 }, winner: undefined, hidden: true },
  { phase: { kind: "night", number: 1 }, winner: "islanders", hidden: false },
] as const)("Cameras hidden: $hidden when the phase that counts is $phase and the winner is $winner", ({ phase, winner, hidden }) => {
  expect(areCamerasHidden({ phase, winner })).toBe(hidden);
});
