// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import { emptyGame, type Game } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { currentLanguage } from "../currentLanguage.svelte";
import { renderPlayer } from "./playerScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

test("a Player sees who is dead, but no Pending Death", () => {
  const game: Game = {
    ...emptyGame,
    seats: [
      { id: "s1", playerName: "Anna" },
      { id: "s2", playerName: "Ben", life: "dead" },
      { id: "s3", playerName: "Clara", life: "pendingDeath" },
    ],
  };

  const view = viewFor(game, "s1", 0);
  renderPlayer({ view });

  const circle = within(screen.getByRole("list", { name: "Seats" }));
  const pictures = circle.getAllByRole("button", { name: /^(Anna|Ben|Clara)/ });
  expect(pictures.map((seat) => seat.textContent?.replace(/\s+/g, " ").trim())).toEqual([
    "Anna you",
    "Ben dead",
    "Clara",
  ]);
});
