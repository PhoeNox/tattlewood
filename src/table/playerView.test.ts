// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import type { Game, Seat } from "./game";
import { viewFor } from "./playerView";

test("a Player sees every Seat in order and which one is theirs", () => {
  const game: Game = {
    seats: [
      { id: "s1", playerName: "Anna" },
      { id: "s2", playerName: "Ben" },
    ],
    rolesDealtOut: false,
  };

  expect(viewFor(game, "s2")).toEqual({
    ownSeat: "s2",
    rolesShown: false,
    seats: [
      { id: "s1", playerName: "Anna", alive: true },
      { id: "s2", playerName: "Ben", alive: true },
    ],
  });
});

test("a field of a Seat reaches a Player only when the view names it", () => {
  const seatWithSecret = { id: "s1", playerName: "Anna", secret: "only for the Moderator" };
  const seat: Seat = seatWithSecret;
  const game: Game = { seats: [seat], rolesDealtOut: false };

  const view = viewFor(game, "s1");

  expect(JSON.stringify(view)).not.toContain("only for the Moderator");
});
