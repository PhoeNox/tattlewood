// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage, playerOf } from "../../session/sessions.fixtures";
import { theModerator } from "../../table/person";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer, openerNamed } from "../table/drawers.fixtures";
import { byDay, renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function renderDay() {
  const storage = emptyGameStorage();
  const game = byDay([{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }]);
  storage.keepGame(game);
  const room = inMemoryRoom();
  const hosted = room.host();
  return { room, hosted, ...renderModerator(hosted, storage) };
}

function openTabs(): (string | undefined)[] {
  return screen.getAllByRole("button", { expanded: true }).map((tab) => tab.textContent?.trim());
}

function useWindowOf(width: number) {
  const usualWidth = window.innerWidth;
  window.innerWidth = width;
  onTestFinished(() => void (window.innerWidth = usualWidth));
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

test("a reloaded page begins with all drawers closed", async () => {
  const { room, hosted, unmount } = renderDay();
  await openDrawer("Chats");
  await openDrawer("History");
  unmount();
  hosted.close();

  renderModerator(room.host());

  expect(screen.queryAllByRole("button", { expanded: true })).toEqual([]);
});

test("the tab of the Chats counts all new messages until they are read, also while the drawer is closed", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const ben = playerOf(room.join(), "Ben");
  await user.click(await screen.findByRole("button", { name: "Give Ben a Seat" }));
  await vi.waitFor(() => expect(get(ben.chats).own).toHaveLength(2));

  ben.write("table", "Good evening");
  ben.write(theModerator, "May I?");
  await vi.waitFor(() => expect(openerNamed(/^Chats/)).toHaveAccessibleName("Chats 2 new"));

  await openDrawer("Chats");
  await user.click(screen.getByRole("heading", { name: "Public Chat" }));
  await vi.waitFor(() => expect(openerNamed(/^Chats/)).toHaveAccessibleName("Chats 1 new"));

  await user.click(openerNamed(/^Chats/));
  ben.write("table", "Anyone?");
  await vi.waitFor(() => expect(openerNamed(/^Chats/)).toHaveAccessibleName("Chats 2 new"));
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
