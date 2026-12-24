// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { defaultChatSettings } from "../../content/chatSettings";
import { playerOf } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { renderModerator } from "./moderatorScreen.fixtures";

const choiceOf = (name: string) => screen.getByRole<HTMLSelectElement>("combobox", { name });
const offered = (name: string) =>
  within(choiceOf(name)).getAllByRole("option").map((option) => option.textContent);

test("the Moderator sets the Chats in a section of their own, which shows only the settings that have an effect", async () => {
  currentLanguage.choose("en");
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const anna = playerOf(room.join(), "Anna");
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));
  const section = within(screen.getByText("Chats", { selector: "summary" }).closest("details")!);

  expect(section.getAllByRole("combobox")).toHaveLength(2);
  expect(offered("Public Chat")).toEqual(["Off", "By day only", "Always"]);
  expect(offered("Moderator Chats")).toEqual(["Off", "On"]);
  expect(choiceOf("Public Chat")).toHaveValue("byDay");
  expect(choiceOf("Moderator Chats")).toHaveValue("always");

  await user.selectOptions(choiceOf("Public Chat"), "Always");
  await user.selectOptions(choiceOf("Moderator Chats"), "Off");

  const chosen = { ...defaultChatSettings, public: "always", moderator: "none" };
  await vi.waitFor(() => expect(get(anna.view)?.chatSettings).toEqual(chosen));
  expect(choiceOf("Public Chat")).toHaveValue("always");
  expect(choiceOf("Moderator Chats")).toHaveValue("none");
});
