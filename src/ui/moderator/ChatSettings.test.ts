// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { playerOf } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { openTableMenu } from "../table/drawers.fixtures";
import { renderModerator } from "./moderatorScreen.fixtures";

const choiceOf = (name: string) => screen.getByRole<HTMLSelectElement>("combobox", { name });
const offered = (name: string) =>
  within(choiceOf(name)).getAllByRole("option").map((option) => option.textContent);

test("the Moderator sets the Chats in a section of their own", async () => {
  currentLanguage.choose("en");
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const anna = playerOf(room.join(), "Anna");
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));
  await openTableMenu();
  const section = within(screen.getByText("Chats", { selector: "summary" }).closest("details")!);

  expect(section.getAllByRole("combobox")).toHaveLength(6);
  expect(offered("Public Chat")).toEqual(["Off", "By day only", "Always"]);
  expect(offered("Moderator Chats")).toEqual(["Off", "On"]);
  expect(offered("Player Chats")).toEqual(["Off", "Only with Neighbours", "With everyone"]);
  expect(offered("Player Chats are open")).toEqual(["By day only", "Always"]);
  expect(offered("Moderator reads Player Chats")).toEqual(["No", "Yes"]);
  expect(offered("Everyone sees who writes to whom")).toEqual(["No", "Yes"]);
  expect(choiceOf("Public Chat")).toHaveValue("byDay");
  expect(choiceOf("Moderator Chats")).toHaveValue("always");
  expect(choiceOf("Player Chats")).toHaveValue("everyone");
  expect(choiceOf("Player Chats are open")).toHaveValue("byDay");
  expect(choiceOf("Moderator reads Player Chats")).toHaveValue("moderatorToo");
  expect(choiceOf("Everyone sees who writes to whom")).toHaveValue("nobody");

  await user.selectOptions(choiceOf("Public Chat"), "Always");
  await user.selectOptions(choiceOf("Moderator Chats"), "Off");

  await user.selectOptions(choiceOf("Player Chats"), "Only with Neighbours");
  await user.selectOptions(choiceOf("Player Chats are open"), "Always");
  await user.selectOptions(choiceOf("Moderator reads Player Chats"), "No");
  await user.selectOptions(choiceOf("Everyone sees who writes to whom"), "Yes");

  const players = {
    between: "neighbours", open: "always", readBy: "theTwo", noticedBy: "everyone",
  };
  const chosen = { public: "always", moderator: "none", players };
  await vi.waitFor(() => expect(get(anna.view)?.chatSettings).toEqual(chosen));
  expect(choiceOf("Public Chat")).toHaveValue("always");
  expect(choiceOf("Moderator Chats")).toHaveValue("none");
  expect(choiceOf("Player Chats")).toHaveValue("neighbours");
  expect(choiceOf("Player Chats are open")).toHaveValue("always");
  expect(choiceOf("Moderator reads Player Chats")).toHaveValue("theTwo");
  expect(choiceOf("Everyone sees who writes to whom")).toHaveValue("everyone");
});
