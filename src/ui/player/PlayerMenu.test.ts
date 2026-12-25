// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import { expect, test } from "vitest";
import { emptyGame } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { currentLanguage } from "../currentLanguage.svelte";
import { openerNamed, openTableMenu } from "../table/drawers.fixtures";
import { renderPlayer } from "./playerScreen.fixtures";

test("the menu of a Player holds the language and nothing that only the Moderator can do", async () => {
  currentLanguage.choose("en");
  const game = { ...emptyGame, seats: [{ id: "s1", playerName: "Anna" }] };
  const view = viewFor(game, "s1", 0);
  renderPlayer({ view });

  await openTableMenu();

  const panelId = openerNamed(/^Menu$/).getAttribute("aria-controls")!;
  const menu = within(document.getElementById(panelId)!);
  expect(menu.getAllByRole("button").map((button) => button.textContent.trim()))
    .toEqual(["Deutsch", "English"]);
  expect(menu.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("button", { name: "Leave the Room" })).toBeNull();
});
