// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { defaultChatSettings } from "../content/chatSettings";
import { emptyGame, type Game, type Seat } from "./game";
import { viewFor } from "./playerView";

test("a Player sees every Seat in order and which one is theirs", () => {
  const game: Game = {
    ...emptyGame,
    seats: [
      { id: "s1", playerName: "Anna" },
      { id: "s2", playerName: "Ben" },
    ],
  };

  expect(viewFor(game, "s2", 0)).toEqual({
    gameNumber: 1,
    seatingNumber: 0,
    ownSeat: "s2",
    rolesShown: false,
    seats: [
      { id: "s1", playerName: "Anna", alive: true, canVote: true, handOvers: 0 },
      { id: "s2", playerName: "Ben", alive: true, canVote: true, handOvers: 0 },
    ],
    wishesToSpeak: [],
    chatSettings: defaultChatSettings,
  });
});

test("a field of a Seat reaches a Player only when the view names it", () => {
  const seatWithSecret = { id: "s1", playerName: "Anna", secret: "only for the Moderator" };
  const seat: Seat = seatWithSecret;
  const game: Game = { ...emptyGame, seats: [seat] };

  const view = viewFor(game, "s1", 0);

  expect(JSON.stringify(view)).not.toContain("only for the Moderator");
});
