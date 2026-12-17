// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import { applyModeratorAction } from "./moderatorAction";

test("the game keeps its own copy of the chosen files", () => {
  const pair = islandPair();
  const game = applyModeratorAction(emptyGame, { type: "chooseGame", ...pair }, Math.random);

  pair.rulebook.teams.pop();
  pair.roleSet.roles.pop();

  expect(game.rulebook).toEqual(islandPair().rulebook);
  expect(game.roleSet).toEqual(islandPair().roleSet);
});

test("choosing another game clears every Role and Team and hides them again", () => {
  const seat = {
    id: "s1",
    playerName: "Anna",
    trueRole: "tide-reader",
    team: "islanders",
    believedRole: "tide-reader",
    believedTeam: "islanders",
  };
  const game: Game = { ...emptyGame, ...islandPair(), seats: [seat], rolesDealtOut: true };

  const chosen = applyModeratorAction(game, { type: "chooseGame", ...islandPair() }, Math.random);

  expect(chosen.rolesDealtOut).toBe(false);
  expect(chosen.seats).toEqual([{ id: "s1", playerName: "Anna" }]);
});
