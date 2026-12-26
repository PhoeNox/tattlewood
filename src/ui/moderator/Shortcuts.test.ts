// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { inMemoryMedia } from "../../media/inMemoryMedia.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import type { Game } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import { openTabs } from "../table/drawers.fixtures";
import { byDay, renderModerator } from "./moderatorScreen.fixtures";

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

test("M switches the microphone as its button does", async () => {
  const user = userEvent.setup();
  screenOf(byDay(seats));
  const microphone = () => screen.getByRole("button", { name: /^Turn microphone/ });

  await user.keyboard("m");
  await vi.waitFor(() => expect(microphone()).toHaveAccessibleName("Turn microphone off"));

  await user.keyboard("M");
  await vi.waitFor(() => expect(microphone()).toHaveAccessibleName("Turn microphone on"));
});
