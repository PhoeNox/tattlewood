// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction } from "../../table/moderatorAction";
import { viewFor } from "../../table/playerView";
import { currentLanguage } from "../currentLanguage.svelte";
import { renderPlayer } from "./playerScreen.fixtures";

beforeEach(() => currentLanguage.choose("de"));

function chosenGame(): Game {
  const chosen = applyModeratorAction(
      emptyGame, { type: "chooseGame", ...islandPair() }, Math.random);
  return { ...chosen, seats: [{ id: "s1", playerName: "Anna" }] };
}

test("a Player sees the phase once the Roles are shown, in the light of the night", async () => {
  const before = viewFor(chosenGame(), "s1", 0);
  const { rerender } = renderPlayer({ view: before });
  expect(screen.queryByRole("heading", { name: "Nacht 1" })).toBeNull();
  expect(document.body.dataset.phase).toBeUndefined();

  const shown = applyModeratorAction(chosenGame(), { type: "showRoles" }, Math.random);
  const night = viewFor(shown, "s1", 0);
  await rerender({ view: night });

  expect(screen.getByRole("heading", { name: "Nacht 1" })).toBeVisible();
  expect(document.body.dataset.phase).toBe("night");
});
