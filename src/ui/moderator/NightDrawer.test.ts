// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import type { Game } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import {
  openDrawer, openerNamed, openTableMenu, openTabs, useWindowOf,
} from "../table/drawers.fixtures";
import { byDay, dealt, renderModerator, takeStep } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];

function renderGame(game: Game) {
  const storage = emptyGameStorage();
  storage.keepGame(game);
  const room = inMemoryRoom();
  const hosted = room.host();
  return { room, hosted, storage, ...renderModerator(hosted, storage) };
}

function nightDrawer(): HTMLElement {
  const id = openerNamed(/^Night/).getAttribute("aria-controls")!;
  return document.getElementById(id)!;
}

test("the Night Order opens at nightfall, and the morning brings back what was there", async () => {
  const user = userEvent.setup();
  renderGame(byDay(seats));

  await user.click(screen.getByRole("button", { name: "Begin Night 2" }));
  expect(openTabs()).toEqual(["Night"]);
  expect(screen.getByRole("region", { name: "Night Order" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Begin Day 2" })).toHaveFocus();

  await takeStep("Begin Day 2");
  expect(openTabs()).toEqual([]);

  await user.click(openerNamed(/^History/));
  await takeStep("Begin Night 3");
  expect(openTabs()).toEqual(["Night"]);

  // the group talks a winner through by night, which is not the morning
  await openTableMenu();
  await user.selectOptions(screen.getByRole("combobox", { name: "Winning Team" }), "Wreckers");
  await user.click(openerNamed(/^Menu/));
  expect(openTabs()).toEqual(["Night"]);

  await takeStep("Begin Day 3");
  expect(openTabs()).toEqual(["History"]);
});

test("what the Moderator chooses at the right during the night stays in the morning", async () => {
  const user = userEvent.setup();
  renderGame(byDay(seats));
  await user.click(openerNamed(/^History/));

  await takeStep("Begin Night 2");
  await user.click(openerNamed(/^Roles/));
  await takeStep("Begin Day 2");
  expect(openTabs()).toEqual(["Roles"]);

  await takeStep("Begin Night 3");
  await user.click(openerNamed(/^Night/));
  await takeStep("Begin Day 3");
  expect(openTabs()).toEqual([]);

  await user.click(openerNamed(/^History/));
  await takeStep("Begin Night 4");
  await user.click(openerNamed(/^Roles/));
  await user.click(openerNamed(/^Night/));
  await takeStep("Begin Day 4");
  expect(openTabs()).toEqual(["History"]);
});

test("without room for two, what opens at the left during the night stays in the morning", async () => {
  useWindowOf(1280);
  const user = userEvent.setup();
  renderGame(byDay(seats));
  await openDrawer("Chats");
  const publicChat = within(screen.getByRole("region", { name: "Public Chat" }));
  await user.type(publicChat.getByRole("textbox", { name: "Message" }), "Owes a");

  await takeStep("Begin Night 2");
  expect(openTabs()).toEqual(["Night"]);
  await openDrawer("Chats");
  await takeStep("Begin Day 2");
  expect(openTabs()).toEqual(["Chats"]);
  expect(publicChat.getByRole("textbox", { name: "Message" })).toHaveValue("Owes a");

  await openDrawer("History");
  await takeStep("Begin Night 3");
  await openDrawer("Talks");
  await takeStep("Begin Day 3");
  expect(openTabs()).toEqual(["Talks"]);

  await openDrawer("History");
  await takeStep("Begin Night 4");
  await openDrawer("Talks");
  await user.click(openerNamed(/^Talks/));
  await takeStep("Begin Day 4");
  expect(openTabs()).toEqual(["History"]);
});

test("without room for two, what nightfall closed at the left comes back unless touched", async () => {
  useWindowOf(1280);
  const user = userEvent.setup();
  renderGame(byDay(seats));
  await openDrawer("Chats");

  await takeStep("Begin Night 2");
  expect(openTabs()).toEqual(["Night"]);
  await takeStep("Begin Day 2");
  expect(openTabs()).toEqual(["Chats"]);

  await takeStep("Begin Night 3");
  await openDrawer("Talks");
  await user.click(openerNamed(/^Talks/));
  await takeStep("Begin Day 3");
  expect(openTabs()).toEqual([]);
});

test("the Night Order of a new night starts at its top, wherever the last one was left", async () => {
  const user = userEvent.setup();
  renderGame(byDay(seats));
  await takeStep("Begin Night 2");
  // jsdom lays nothing out and keeps what is set, as a browser does for a closed drawer
  nightDrawer().scrollTop = 180;
  await user.click(openerNamed(/^Night/));

  await takeStep("Begin Day 2");
  await takeStep("Begin Night 3");

  expect(nightDrawer().scrollTop).toBe(0);
});

test("showing the Roles puts the Night Order in place of the dealing, which stays gone", async () => {
  renderGame(dealt(seats));
  await openDrawer("Deal");

  await takeStep("Show the Roles");
  expect(openTabs()).toEqual(["Night"]);
  expect(screen.getByRole("region", { name: "Night Order" })).toBeVisible();

  await takeStep("Begin Day 1");
  expect(openTabs()).toEqual([]);
});

test("a page reloaded during the night saw no nightfall, so the morning changes nothing", async () => {
  const { room, hosted, storage, unmount } = renderGame(byDay(seats));
  await takeStep("Begin Night 2");
  unmount();
  hosted.close();

  const hostedAnew = room.host();
  renderModerator(hostedAnew, storage);
  expect(openTabs()).toEqual([]);
  await openDrawer("Night");
  await takeStep("Begin Day 2");

  expect(openTabs()).toEqual(["Night"]);
});
