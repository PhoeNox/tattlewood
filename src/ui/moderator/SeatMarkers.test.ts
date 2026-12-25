// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, screen, within } from "@testing-library/svelte";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import { openTableMenu } from "../table/drawers.fixtures";
import { renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function dealtTable(pair = islandPair()): UserEvent {
  const storage = emptyGameStorage();
  storage.keepGame({
    ...emptyGame,
    ...pair,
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

test("two Markers that read the same in the language of the page are both offered", async () => {
  const pair = islandPair();
  const roles = pair.roleSet.roles.map((role) =>
    ({ ...role, markers: [{ de: role.id, en: "Chosen" }] }));
  const user = dealtTable({ ...pair, roleSet: { ...pair.roleSet, roles } });

  await user.click(plus("Ben"));

  expect(offeredIn("Markers of the Roles in play")).toEqual(["Chosen", "Chosen", "Chosen"]);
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
});

test("a tag tells its Marker in full on keyboard focus, on hover and after a long press", async () => {
  const user = dealtTable();
  const marker = "Claims to have seen the lantern go out";
  await placeOwn(user, "Ben", marker, "Second", "Third");
  const [first, others] = markers("Ben");

  first.focus();
  const told = within(await screen.findByRole("tooltip"));
  expect(told.getByText(marker)).toBeVisible();
  expect(told.getByText("A click removes it.")).toBeVisible();
  others.focus();
  await vi.waitFor(() => {
    const further = within(screen.getByRole("tooltip"));
    expect(further.getByText("Second")).toBeVisible();
    expect(further.getByText("Third")).toBeVisible();
  });
  others.blur();
  await user.hover(first);
  expect(await screen.findByRole("tooltip")).toHaveTextContent(marker);
  await user.unhover(first);

  await fireEvent.pointerDown(first, { pointerType: "touch" });
  expect(await screen.findByRole("tooltip")).toHaveTextContent(marker);
  await fireEvent.pointerUp(first, { pointerType: "touch" });
  await fireEvent.click(first, { detail: 1 });

  expect(markersAt("Ben")).toEqual([marker, "+2 Second, Third"]);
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

test("the focus returns to \"+n\" while it stands, and to the plus once it is gone", async () => {
  const user = dealtTable();
  await placeOwn(user, "Ben", "First", "Second", "Third", "Fourth");

  async function removeThroughFurther(marker: string): Promise<void> {
    markers("Ben")[1].focus();
    await user.keyboard("{Enter}");
    dialog().getByRole("button", { name: `Remove Marker ${marker}` }).focus();
    await user.keyboard("{Enter}");
  }

  await removeThroughFurther("Fourth");
  await vi.waitFor(() => expect(markers("Ben")[1]).toHaveFocus());
  await removeThroughFurther("Third");

  await vi.waitFor(() => expect(plus("Ben")).toHaveFocus());
  await user.keyboard("{Enter}");
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(markersAt("Ben")).toEqual(["First", "Second"]);
});

test("an Enter after a click that removed a Marker removes no other one", async () => {
  const user = dealtTable();
  await placeOwn(user, "Ben", "First", "Second");

  await user.click(markers("Ben")[0]);
  await user.keyboard("{Enter}");

  expect(markersAt("Ben")).toEqual(["Second"]);
});

test("a double click removes only the Marker clicked, not the one that moves up", async () => {
  const user = dealtTable();
  await placeOwn(user, "Ben", "Asked twice", "Owes a favour");
  const [first, second] = markers("Ben");

  await user.pointer([
    { keys: "[MouseLeft]", target: first },
    { keys: "[MouseLeft]", target: second },
  ]);

  expect(markersAt("Ben")).toEqual(["Owes a favour"]);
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

test("what was begun for a Marker goes with the game", async () => {
  const user = dealtTable();
  await user.click(plus("Ben"));
  await user.type(dialog().getByLabelText("Own Marker"), "Owes a");
  await user.keyboard("{Escape}");

  await openTableMenu();
  const gameEnd = within(screen.getByRole("region", { name: "End of the game" }));
  await user.click(gameEnd.getByRole("button", { name: "New game" }));
  await user.click(gameEnd.getByRole("button", { name: "Clear and start anew" }));
  await user.click(plus("Ben"));

  expect(dialog().getByLabelText("Own Marker")).toHaveValue("");
});

test("an empty own Marker is not placed", async () => {
  const user = dealtTable();
  await user.click(plus("Anna"));

  await user.type(dialog().getByLabelText("Own Marker"), "   {Enter}");
  await user.click(dialog().getByRole("button", { name: "Add" }));

  expect(markersAt("Anna")).toEqual([]);
});

test("the menu at a Seat offers no Markers", async () => {
  const user = dealtTable();

  await user.click(picture("Ben"));

  expect(screen.getByRole("heading", { name: "Ben" })).toBeVisible();
  expect(screen.queryByRole("region", { name: "Markers" })).toBeNull();
  expect(screen.queryByLabelText("Own Marker")).toBeNull();
});
