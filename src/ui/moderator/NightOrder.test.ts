// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction } from "../../table/moderatorAction";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer } from "../table/drawers.fixtures";
import { renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));
afterEach(() => vi.useRealTimers());

const start = Date.UTC(2026, 0, 1);

function shownGame(): Game {
  const chosen = applyModeratorAction(
      emptyGame, { type: "chooseGame", ...islandPair() }, Math.random);
  const seats = [
    { id: "s1", playerName: "Anna", trueRole: "tide-reader", team: "islanders" },
    { id: "s2", playerName: "Ben", trueRole: "false-pilot", team: "wreckers" },
    { id: "s3", playerName: "Clara", trueRole: "lantern-thief", team: "wreckers" },
  ];
  return applyModeratorAction({ ...chosen, seats }, { type: "showRoles" }, Math.random);
}

function nightOrder() {
  return within(screen.getByRole("region", { name: "Night Order" }));
}

test("the Moderator works through the Night Order and switches between night and day", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(shownGame());
  renderModerator(inMemoryRoom().host(), storage);
  expect(document.body.dataset.phase).toBe("night");
  expect(screen.getByRole("heading", { name: "Night 1" })).toBeVisible();

  await openDrawer("Night");
  const entries = nightOrder().getAllByRole("button");
  expect(entries.map((entry) => entry.textContent?.replace(/\s+/g, " ").trim())).toEqual([
    "1 Wreckers Ben, Clara The Wreckers see each other.",
    "2 Tide Reader Anna Name one Role that is in play.",
    "3 Wait a moment before you begin the day.",
  ]);
  expect(entries[0]).toHaveAttribute("aria-current", "step");

  await user.click(entries[1]);
  await user.click(entries[0]);
  await user.click(entries[1]);
  expect(entries.map((entry) => entry.getAttribute("aria-pressed"))).toEqual([
    "true",
    "false",
    "false",
  ]);
  expect(entries[1]).toHaveAttribute("aria-current", "step");

  vi.setSystemTime(start);
  await openDrawer("Game");
  const phaseSwitch = screen.getByRole("button", { name: "Begin Day 1" });
  await user.click(phaseSwitch);
  await user.click(phaseSwitch);

  expect(document.body.dataset.phase).toBe("day");
  expect(screen.getByRole("heading", { name: "Day 1" })).toBeVisible();
  await openDrawer("Night");
  expect(screen.queryByRole("region", { name: "Night Order" })).toBeNull();
  await openDrawer("Game");

  vi.setSystemTime(start + 999);
  await user.click(phaseSwitch);
  expect(screen.getByRole("heading", { name: "Day 1" })).toBeVisible();

  vi.setSystemTime(start + 1000);
  await user.click(screen.getByRole("button", { name: "Begin Night 2" }));

  await openDrawer("Night");
  const laterEntries = nightOrder().getAllByRole("button");
  expect(laterEntries[2]).toHaveTextContent("Lantern Thief Clara");
  expect(laterEntries[1]).toHaveTextContent("Net Mender not in play");
  expect(laterEntries.map((entry) => entry.getAttribute("aria-pressed"))).toEqual([
    "false",
    "false",
    "false",
  ]);
});
