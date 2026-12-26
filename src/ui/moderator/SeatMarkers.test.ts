// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import { renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function dealtTable(): UserEvent {
  const storage = emptyGameStorage();
  storage.keepGame({
    ...emptyGame,
    ...islandPair(),
    seats: [
      { id: "s1", playerName: "Anna", trueRole: "net-mender" },
      { id: "s2", playerName: "Ben", trueRole: "lantern-thief" },
      { id: "s3", playerName: "Clara", trueRole: "pebble-painter" },
    ],
    rolesShown: true,
  });
  renderModerator(inMemoryRoom().host(), storage);
  return userEvent.setup();
}

function picture(name: string): HTMLElement {
  const circle = screen.getByRole("list", { name: "Seats" });
  return within(circle).getByRole("button", { name: new RegExp(`^${name}`) });
}

function markers(name: string): HTMLElement[] {
  return within(picture(name).closest("li")!).queryAllByRole("listitem")
    .map((item) => within(item).getByRole("button"));
}

function markersAt(name: string): (string | undefined)[] {
  return markers(name).map((marker) => marker.textContent.trim());
}

function plus(name: string): HTMLElement {
  return screen.getByRole("button", { name: `Add a Marker to ${name}` });
}

function dialog() {
  return within(screen.getByRole("dialog"));
}

function offeredIn(group: string): string[] {
  const buttons = within(dialog().getByRole("group", { name: group })).getAllByRole("button");
  return buttons.map((button) => button.textContent.trim());
}

async function placeOwn(user: UserEvent, name: string, ...texts: string[]): Promise<void> {
  for (const text of texts) {
    await user.click(plus(name));
    await user.type(dialog().getByLabelText("Own Marker"), `${text}{Enter}`);
  }
}

test("the Moderator places offered and own Markers at a Seat and removes them there", async () => {
  const user = dealtTable();

  await user.click(plus("Ben"));
  expect(screen.getByRole("dialog", { name: "Markers for Ben" })).toBeVisible();
  expect(offeredIn("Markers of the Roles in play")).toEqual(["Sheltered", "In the dark"]);
  expect(offeredIn("Other Markers")).toEqual(["Read", "Silence used", "Muddled", "Misguided"]);
  await user.click(dialog().getByRole("button", { name: "In the dark" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await placeOwn(user, "Ben", "Owes a favour");

  expect(markersAt("Ben")).toEqual(["In the dark", "Owes a favour"]);
  expect(markersAt("Anna")).toEqual([]);
  await user.click(plus("Ben"));
  expect(offeredIn("Markers of the Roles in play")).toEqual(["Sheltered"]);
  await user.keyboard("{Escape}");

  await user.click(screen.getByRole("button", { name: "Remove Marker In the dark" }));

  expect(markersAt("Ben")).toEqual(["Owes a favour"]);
});

test("more Markers than shown are told at once and all removable in the dialog", async () => {
  const user = dealtTable();
  await placeOwn(user, "Ben", "First", "Second");
  expect(markersAt("Ben")).toEqual(["First", "Second"]);
  await placeOwn(user, "Ben", "Third");
  const [first, others] = markers("Ben");
  expect(first).toHaveTextContent("First");
  expect(others).toHaveTextContent("+2");
  expect(others).toHaveTextContent("Second, Third");

  await user.click(others);
  const placed = within(dialog().getByRole("group", { name: "On this Seat" }));
  expect(placed.getAllByRole("button")).toHaveLength(3);
  await user.click(placed.getByRole("button", { name: "Remove Marker Second" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(markersAt("Ben")).toEqual(["First", "Third"]);
  // where the dialog was opened from is gone
  expect(plus("Ben")).toHaveFocus();
});

test("the keyboard reaches the plus and the Markers, and keeps its place at the Seat", async () => {
  const user = dealtTable();
  await placeOwn(user, "Ben", "First", "Second");

  expect(plus("Ben")).toHaveFocus();
  await user.keyboard("{Enter}{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(plus("Ben")).toHaveFocus();

  await user.tab({ shift: true });
  await user.tab({ shift: true });
  expect(markers("Ben")[0]).toHaveFocus();
  await user.keyboard("{Enter}");

  expect(markersAt("Ben")).toEqual(["Second"]);
  expect(plus("Ben")).toHaveFocus();
});

test("an own Marker begun for a Seat is offered again there only, until added", async () => {
  const user = dealtTable();
  const field = () => dialog().getByLabelText("Own Marker");
  await user.click(plus("Ben"));
  await user.type(field(), "Owes a");
  await user.keyboard("{Escape}");
  await user.click(plus("Anna"));
  expect(field()).toHaveValue("");
  await user.keyboard("{Escape}");

  await user.click(plus("Ben"));
  expect(field()).toHaveValue("Owes a");
  await user.type(field(), " favour{Enter}");

  expect(markersAt("Ben")).toEqual(["Owes a favour"]);
  await user.click(plus("Ben"));
  expect(field()).toHaveValue("");
});
