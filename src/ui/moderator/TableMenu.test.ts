// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage, playerOf } from "../../session/sessions.fixtures";
import { drag } from "../clickBeside.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { openTableMenu } from "../table/drawers.fixtures";
import { byDay, renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function renderDay() {
  const storage = emptyGameStorage();
  const game = byDay();
  storage.keepGame(game);
  const room = inMemoryRoom();
  const host = room.host();
  renderModerator(host, storage);
  return room;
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

test("the menu closes with Escape, which gives the focus back, and with a click beside it", async () => {
  const user = userEvent.setup();
  renderDay();
  const menu = screen.getByRole("button", { name: "Menu" });
  await user.click(menu);
  await user.tab();

  await user.keyboard("{Escape}");

  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(menu).toHaveFocus();

  await user.click(menu);
  const beside = screen.getByRole("heading", { name: "Day 1" });
  await drag(user, invitation()!, beside);
  expect(menu).toHaveAttribute("aria-expanded", "true");
  await user.click(beside);

  expect(menu).toHaveAttribute("aria-expanded", "false");
});

test("during a game whoever waits is a notice beside the menu, with all drawers closed", async () => {
  const user = userEvent.setup();
  const room = renderDay();
  expect(screen.queryByText("Nobody is waiting.")).toBeNull();
  playerOf(room.join(), "Dora");

  expect(await screen.findByText("Dora is waiting for a Seat")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Give Dora a Seat" }));

  expect(screen.queryByText("Dora is waiting for a Seat")).toBeNull();
  const seats = screen.getByRole("list", { name: "Seats" });
  expect(seats).toHaveTextContent("Dora");
});
