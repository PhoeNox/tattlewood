// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer, openerNamed, openTabs, useWindowOf } from "../table/drawers.fixtures";
import { byDay, renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function renderDay() {
  const storage = emptyGameStorage();
  const game = byDay([{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }]);
  storage.keepGame(game);
  renderModerator(inMemoryRoom().host(), storage);
}

test("a click on a tab opens, changes and closes the drawer of its side", async () => {
  const user = userEvent.setup();
  renderDay();
  expect(screen.queryAllByRole("button", { expanded: true })).toEqual([]);
  expect(screen.queryByRole("region", { name: "History" })).toBeNull();

  await user.click(openerNamed(/^History/));
  expect(openTabs()).toEqual(["History"]);
  expect(screen.getByRole("region", { name: "History" })).toBeVisible();

  await user.click(openerNamed(/^Roles/));
  expect(openTabs()).toEqual(["Roles"]);
  expect(screen.queryByRole("region", { name: "History" })).toBeNull();
  expect(screen.getByRole("region", { name: "All Roles" })).toBeVisible();

  await user.click(openerNamed(/^Chats/));
  expect(openTabs()).toEqual(["Chats", "Roles"]);

  await user.click(openerNamed(/^Roles/));
  expect(openTabs()).toEqual(["Chats"]);
  expect(screen.queryByRole("region", { name: "All Roles" })).toBeNull();
});

test("without room for two, opening a drawer closes the one on the other side", async () => {
  useWindowOf(1280);
  renderDay();

  await openDrawer("Chats");
  await openDrawer("History");
  expect(openTabs()).toEqual(["History"]);

  await openDrawer("Talks");
  expect(openTabs()).toEqual(["Talks"]);
});

test("what was begun in a drawer is still there when it is opened again", async () => {
  const user = userEvent.setup();
  renderDay();
  await openDrawer("Chats");
  const publicChat = within(screen.getByRole("region", { name: "Public Chat" }));
  await user.type(publicChat.getByRole("textbox", { name: "Message" }), "Owes a");

  await openDrawer("Talks");
  await openDrawer("Chats");

  expect(publicChat.getByRole("textbox", { name: "Message" })).toHaveValue("Owes a");
});
