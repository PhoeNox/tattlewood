// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { inMemoryMedia } from "../../media/inMemoryMedia.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import {
  openDrawer, openerNamed, openTableMenu, openTabs, useWindowOf,
} from "../table/drawers.fixtures";
import { byDay, dealt, renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];

function screenOf(game: Game) {
  const storage = emptyGameStorage();
  storage.keepGame(game);
  const hosted = inMemoryRoom().host();
  renderModerator(hosted, storage, inMemoryMedia());
}

test("each drawer has a key that opens and closes it as its tab does", async () => {
  const user = userEvent.setup();
  screenOf(byDay(seats));

  for (const [key, title] of [["t", "Talks"], ["c", "Chats"], ["n", "Night"], ["r", "Roles"]]) {
    await user.keyboard(key);
    expect(openTabs()).toContain(title);
  }
  await user.keyboard("h");
  expect(openTabs()).toEqual(["Chats", "History"]);

  await user.keyboard("{Shift>}H{/Shift}c");
  expect(openTabs()).toEqual([]);
});

test("a key opens a drawer in a narrow window and closes the one on the other side", async () => {
  const user = userEvent.setup();
  useWindowOf(1280);
  screenOf(byDay(seats));
  await openDrawer("Chats");

  await user.keyboard("h");

  expect(openTabs()).toEqual(["History"]);
});

test("the focus goes to the tab only if a key hides what had it", async () => {
  const user = userEvent.setup();
  screenOf(dealt(seats));
  const menuButton = openerNamed(/^Menu$/);
  menuButton.focus();

  await user.keyboard("n");
  expect(menuButton).toHaveFocus();

  const drawerId = openerNamed(/^Deal/).getAttribute("aria-controls")!;
  within(document.getElementById(drawerId)!).getAllByRole("button")[0].focus();
  await user.keyboard("n");

  await vi.waitFor(() => expect(openerNamed(/^Deal/)).toHaveFocus());
});

test("the key for the Night Order deals before the Roles are shown", async () => {
  const user = userEvent.setup();
  screenOf(dealt(seats));
  await openTableMenu();

  const list = within(screen.getByText("Keyboard shortcuts").closest("details")!);
  const rows = list.getAllByRole("listitem")
    .map((row) => row.textContent?.replace(/\s+/g, " ").trim());
  expect(rows).toEqual([
    "M Turn microphone on or off",
    "T Open or close Talks",
    "C Open or close Chats",
    "N Open or close Deal",
    "R Open or close Roles",
  ]);

  await user.keyboard("n");

  expect(openTabs()).toContain("Deal");
});

test("M switches the microphone as its button does", async () => {
  const user = userEvent.setup();
  screenOf(byDay(seats));
  const microphone = () => screen.getByRole("button", { name: /^Turn microphone/ });

  await user.keyboard("m");
  await vi.waitFor(() => expect(microphone()).toHaveAccessibleName("Turn microphone off"));

  await user.keyboard("M");
  await vi.waitFor(() => expect(microphone()).toHaveAccessibleName("Turn microphone on"));
});

test("the buttons that a key presses tell which one", () => {
  screenOf(byDay(seats));

  const told = [/^Turn microphone/, /^History/].map((name) => screen.getByRole("button", { name }));

  expect(told.map((button) => button.getAttribute("aria-keyshortcuts"))).toEqual(["M", "H"]);
  expect(told.map((button) => button.title)).toEqual(["Turn microphone on (M)", "Key: H"]);
});

test("while a game is chosen, no drawer that is out of sight opens", async () => {
  screenOf({ ...emptyGame, seats });
  await fireEvent.click(screen.getByRole("button", { name: "Choose a game" }));

  await fireEvent.keyDown(document.body, { key: "c" });
  await fireEvent.click(screen.getByRole("button", { name: "Back to the table" }));

  expect(openTabs()).toEqual([]);
});
