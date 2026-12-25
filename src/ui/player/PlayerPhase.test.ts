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

test("by day the table stands in daylight", () => {
  const shown = applyModeratorAction(chosenGame(), { type: "showRoles" }, Math.random);
  const day = applyModeratorAction(shown, { type: "nextPhase" }, Math.random);

  const view = viewFor(day, "s1", 0);

  renderPlayer({ view });

  expect(screen.getByRole("heading", { name: "Tag 1" })).toBeVisible();
  expect(document.body.dataset.phase).toBe("day");
});

test("the light of the night stays when a winner is entered at night", () => {
  const shown = applyModeratorAction(chosenGame(), { type: "showRoles" }, Math.random);
  const won = applyModeratorAction(shown, { type: "chooseWinner", team: "islanders" }, Math.random);

  renderPlayer({ view: viewFor(won, "s1", 0) });

  expect(screen.getByText(/^Team .* gewinnt$/)).toBeVisible();
  expect(screen.getByText("Nacht 1")).toBeVisible();
  expect(document.body.dataset.phase).toBe("night");
});
