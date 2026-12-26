// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";

function withSnapshot(): Game {
  const seats = [
    { id: "s1", playerName: "Anna", trueRole: "net-mender" },
    { id: "s2", playerName: "Ben", trueRole: "lantern-thief" },
  ];
  const game: Game = { ...emptyGame, ...islandPair(), seats, rolesShown: true };
  return applyModeratorAction(
    game, { type: "sendSnapshot", seat: "s2", madeAt: 1_000 }, Math.random,
  );
}

test("a Snapshot names the Phase only once the Roles are shown", () => {
  const seats = [{ id: "s1", playerName: "Anna" }];
  const chosen = applyModeratorAction(
    { ...emptyGame, seats },
    { type: "chooseGame", ...islandPair() },
    Math.random,
  );
  const shown = applyModeratorAction(chosen, { type: "showRoles" }, Math.random);

  const [before, after] = [chosen, shown].map((game) => applyModeratorAction(
    game,
    { type: "sendSnapshot", seat: "s1", madeAt: 1_000 },
    Math.random,
  ).seats[0].snapshot);

  expect(before?.phase).toBeUndefined();
  expect(after?.phase).toEqual({ kind: "night", number: 1 });
});

test.each<ModeratorAction>([
  { type: "dealRoles", roles: ["net-mender", "lantern-thief"] },
  { type: "chooseGame", ...islandPair() },
])("a Snapshot of Roles dealt earlier is dropped by $type", (action) => {
  const changed = applyModeratorAction(withSnapshot(), action, Math.random);

  expect(changed.seats.map((seat) => seat.snapshot)).toEqual([undefined, undefined]);
});
