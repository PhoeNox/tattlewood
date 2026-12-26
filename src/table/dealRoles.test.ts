// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { dealRoles } from "./dealRoles";
import { emptyGame, type Game } from "./game";

function islandGame(...names: string[]): Game {
  const seats = names.map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  return { ...emptyGame, ...islandPair(), seats };
}

test("each chosen Role goes to one Seat in an order the random numbers decide", () => {
  const game = islandGame("Anna", "Ben", "Clara");
  const alwaysFirst = () => 0;

  const dealt = dealRoles(game, ["tide-reader", "net-mender", "lantern-thief"], alwaysFirst);

  expect(dealt.seats.map((seat) => seat.trueRole)).toEqual([
    "net-mender",
    "lantern-thief",
    "tide-reader",
  ]);
});

test("each Seat gets the default Team of its Role Type", () => {
  const game = islandGame("Anna", "Ben");
  const alwaysLast = () => 0.999;

  const dealt = dealRoles(game, ["tide-reader", "false-pilot"], alwaysLast);

  expect(dealt.seats).toMatchObject([
    { trueRole: "tide-reader", team: "islanders" },
    { trueRole: "false-pilot", team: "wreckers" },
  ]);
});

test("dealing again replaces every Role, Team and prepared believed value", () => {
  const prepared = dealRoles(
    islandGame("Anna", "Ben"), ["tide-reader", "lantern-thief"], Math.random,
  );
  const seats = prepared.seats.map((seat) => ({
    ...seat,
    believedRole: "goat-keeper",
    believedTeam: "wreckers",
  }));
  const game = { ...prepared, seats, rolesShown: true };

  const dealt = dealRoles(game, ["kelp-farmer"], Math.random);

  expect(dealt.rolesShown).toBe(false);
  const identities = dealt.seats.map(({ trueRole, team, believedRole, believedTeam }) =>
    [trueRole, team, believedRole, believedTeam]);
  expect(identities).toContainEqual(["kelp-farmer", "islanders", undefined, undefined]);
  expect(identities).toContainEqual([undefined, undefined, undefined, undefined]);
});
