// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { emptyGame, type Game } from "./game";
import { lifeOf, type Life } from "./life";
import { applyModeratorAction } from "./moderatorAction";

const game: Game = {
  ...emptyGame,
  seats: [
    { id: "s1", playerName: "Anna" },
    { id: "s2", playerName: "Ben" },
  ],
};

function withLife(before: Game, life: Life): Game {
  return applyModeratorAction(before, { type: "changeLife", seat: "s2", life }, Math.random);
}

test("a Seat goes from any life to any other", () => {
  const lives: Life[] = ["pendingDeath", "alive", "dead", "pendingDeath", "dead", "alive"];

  const changes = lives.reduce<Game[]>(
    (games, life) => [...games, withLife(games.at(-1) ?? game, life)],
    [],
  );

  expect(changes.map((changed) => changed.seats.map(lifeOf))).toEqual(
    lives.map((life) => ["alive", life]),
  );
});
