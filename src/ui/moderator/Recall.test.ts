// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { nominated, renderModerator, takeStep } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

test("by day, also in a Nomination, one click recalls everyone, and by night that is not offered", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(nominated());
  renderModerator(inMemoryRoom().host(), storage);
  const recall = () => screen.queryByRole("button", { name: "Recall everyone" });

  await user.click(recall()!);

  const told = screen.getByText("The Moderator asks everyone back to the table");
  expect(told).toBeVisible();
  await takeStep("Cancel the nomination");
  await takeStep("Begin Night 2");
  expect(recall()).toBeNull();
});
