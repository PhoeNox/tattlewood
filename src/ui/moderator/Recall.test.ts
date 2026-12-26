// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { nominated, renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

test("by day, also in a Nomination, one click recalls everyone", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(nominated());
  renderModerator(inMemoryRoom().host(), storage);

  await user.click(screen.getByRole("button", { name: "Recall everyone" }));

  const told = screen.getByText("The Moderator asks everyone back to the table");
  expect(told).toBeVisible();
});
