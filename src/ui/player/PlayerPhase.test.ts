// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction } from "../../table/moderatorAction";
import { viewFor } from "../../table/playerView";
import { currentLanguage } from "../currentLanguage.svelte";
import { besidesView } from "./playerScreen.fixtures";
import PlayerScreen from "./PlayerScreen.svelte";

beforeEach(() => currentLanguage.choose("de"));

function chosenGame(): Game {
  const chosen = applyModeratorAction(
      emptyGame, { type: "chooseGame", ...islandPair() }, Math.random);
  return { ...chosen, seats: [{ id: "s1", playerName: "Anna" }] };
}

test("a Player sees the phase once the Roles are shown, on a dark ground by night", async () => {
  const before = viewFor(chosenGame(), "s1", 0);
  const { rerender } = render(PlayerScreen, { view: before, ...besidesView });
  expect(screen.queryByRole("heading", { name: "Nacht 1" })).toBeNull();
  expect(document.body.dataset.phase).toBeUndefined();

  const shown = applyModeratorAction(chosenGame(), { type: "showRoles" }, Math.random);
  const night = viewFor(shown, "s1", 0);
  await rerender({ view: night, ...besidesView });

  expect(screen.getByRole("heading", { name: "Nacht 1" })).toBeVisible();
  expect(document.body.dataset.phase).toBe("night");
});

test("by day the ground is light", () => {
  const shown = applyModeratorAction(chosenGame(), { type: "showRoles" }, Math.random);
  const day = applyModeratorAction(shown, { type: "nextPhase" }, Math.random);

  const view = viewFor(day, "s1", 0);

  render(PlayerScreen, { view, ...besidesView });

  expect(screen.getByRole("heading", { name: "Tag 1" })).toBeVisible();
  expect(document.body.dataset.phase).toBe("day");
});

test("the ground stays dark when a winner is entered at night", () => {
  const shown = applyModeratorAction(chosenGame(), { type: "showRoles" }, Math.random);
  const won = applyModeratorAction(shown, { type: "chooseWinner", team: "islanders" }, Math.random);

  render(PlayerScreen, { view: viewFor(won, "s1", 0), ...besidesView });

  expect(screen.getByText(/^Team .* gewinnt$/)).toBeVisible();
  expect(document.body.dataset.phase).toBe("night");
});
