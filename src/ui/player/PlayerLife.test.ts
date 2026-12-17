// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import { emptyGame, type Game } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { noNotes } from "../../table/privateNotes";
import { currentLanguage } from "../currentLanguage.svelte";
import PlayerScreen from "./PlayerScreen.svelte";

beforeEach(() => currentLanguage.choose("en"));

const withoutNotes = { moderatorAway: false, notes: noNotes, onnote: () => {}, onact: () => {} };

test("a Player sees who is dead, but no Pending Death", () => {
  const game: Game = {
    ...emptyGame,
    seats: [
      { id: "s1", playerName: "Anna" },
      { id: "s2", playerName: "Ben", life: "dead" },
      { id: "s3", playerName: "Clara", life: "pendingDeath" },
    ],
  };

  const view = viewFor(game, "s1");
  render(PlayerScreen, { view, ...withoutNotes });

  const seats = within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
  expect(seats.map((seat) => seat.textContent?.replace(/\s+/g, " ").trim())).toEqual([
    "Anna you",
    "Ben dead",
    "Clara",
  ]);
});
