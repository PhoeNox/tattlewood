// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import {
  openDrawer, openerNamed, openTableMenu, openTabs, useWindowOf,
} from "../table/drawers.fixtures";
import { byDay, renderModerator, takeStep } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];

function renderDay() {
  const storage = emptyGameStorage();
  storage.keepGame(byDay(seats));
  renderModerator(inMemoryRoom().host(), storage);
}

test("the Night Order opens at nightfall, and the morning brings back what was there", async () => {
  const user = userEvent.setup();
  renderDay();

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

test("without room for two, what nightfall closed at the left comes back unless touched", async () => {
  useWindowOf(1280);
  const user = userEvent.setup();
  renderDay();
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
