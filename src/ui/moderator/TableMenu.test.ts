// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { openTableMenu } from "../table/drawers.fixtures";
import { byDay, renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function renderDay() {
  const storage = emptyGameStorage();
  const game = byDay();
  storage.keepGame(game);
  renderModerator(inMemoryRoom().host(), storage);
}

const invitation = () => screen.queryByRole("textbox", { name: "Invitation" });
const settings = ["Chats", "Pace of a vote in turn", "TURN relay"];
const setting = (name: string) => screen.getByText(name, { selector: "summary, summary span" });

test("the menu holds the Invitation, the settings, the end of the game and leaving, all out of sight until it is opened", async () => {
  renderDay();
  expect(invitation()).toBeNull();
  settings.forEach((name) => expect(setting(name)).not.toBeVisible());

  await openTableMenu();

  expect(invitation()).toBeVisible();
  settings.forEach((name) => expect(setting(name)).toBeVisible());
  expect(screen.getByRole("button", { name: "English" })).toBeVisible();
  expect(screen.getByRole("region", { name: "End of the game" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Leave the Room" })).toBeVisible();
});
