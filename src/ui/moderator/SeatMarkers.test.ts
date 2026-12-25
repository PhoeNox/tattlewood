// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame } from "../../table/game";
import { renderModerator } from "./moderatorScreen.fixtures";

function dealtTable() {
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
}

function picture(name: string): HTMLElement {
  const circle = screen.getByRole("list", { name: "Seats" });
  return within(circle).getByRole("button", { name: new RegExp(`^${name}`) });
}

function markers(name: string): HTMLElement[] {
  return within(picture(name).closest("li")!).queryAllByRole("listitem");
}

function markersAt(name: string): string[] {
  return markers(name).map((item) => item.textContent);
}

test("the Moderator places offered and own Markers on a Seat and removes them", async () => {
  const user = userEvent.setup();
  dealtTable();
  await user.click(picture("Ben"));
  const section = screen.getByRole("region", { name: "Markers" });
  const offered = within(section).getByRole("group", { name: "Markers of the Roles in play" });
  expect(within(offered).getAllByRole("button").map((button) => button.textContent?.trim()))
    .toEqual(["Sheltered", "In the dark"]);

  await user.click(within(offered).getByRole("button", { name: "In the dark" }));
  await user.type(within(section).getByLabelText("Own Marker"), "Owes a favour{Enter}");

  expect(markersAt("Ben")).toEqual(["In the dark", "Owes a favour"]);
  expect(markersAt("Anna")).toEqual([]);
  expect(within(section).getByLabelText("Own Marker")).toHaveValue("");
  expect(within(offered).getAllByRole("button").map((button) => button.textContent?.trim()))
    .toEqual(["Sheltered"]);

  await user.click(within(section).getByRole("button", { name: "Remove Marker In the dark" }));

  expect(markersAt("Ben")).toEqual(["Owes a favour"]);
});

test("a Seat has room for two Markers, and names the others together when there are more", async () => {
  const user = userEvent.setup();
  dealtTable();
  await user.click(picture("Ben"));
  const field = screen.getByLabelText("Own Marker");

  await user.type(field, "First{Enter}Second{Enter}");
  expect(markersAt("Ben")).toEqual(["First", "Second"]);

  await user.type(field, "Third{Enter}");
  const [first, others] = markers("Ben");
  expect(first).toHaveTextContent("First");
  expect(others).toHaveTextContent("+2");
  expect(others).toHaveTextContent("Second, Third");
  expect(within(others).getByRole("button")).toHaveAttribute("title", "Second, Third");
});

test("a double click removes only the Marker clicked, not the one that moves up under the pointer", async () => {
  const user = userEvent.setup();
  dealtTable();
  await user.click(picture("Ben"));
  const section = screen.getByRole("region", { name: "Markers" });
  await user.type(within(section).getByLabelText("Own Marker"), "Asked twice{Enter}");
  await user.type(within(section).getByLabelText("Own Marker"), "Asked twice{Enter}");
  await user.type(within(section).getByLabelText("Own Marker"), "Owes a favour{Enter}");
  const [first, second] = within(section).getAllByRole("button", { name: "Remove Marker Asked twice" });

  await user.pointer([
    { keys: "[MouseLeft]", target: first },
    { keys: "[MouseLeft]", target: second },
  ]);

  expect(markersAt("Ben")).toEqual(["Asked twice", "Owes a favour"]);
});

test("an own Marker begun for one Seat is not carried over to the next", async () => {
  const user = userEvent.setup();
  dealtTable();
  await user.click(picture("Ben"));
  await user.type(screen.getByLabelText("Own Marker"), "Owes a favour");

  await user.click(picture("Anna"));

  expect(screen.getByLabelText("Own Marker")).toHaveValue("");
});

test("an empty own Marker is not placed", async () => {
  const user = userEvent.setup();
  dealtTable();
  await user.click(picture("Anna"));
  const section = screen.getByRole("region", { name: "Markers" });

  await user.type(within(section).getByLabelText("Own Marker"), "   {Enter}");
  await user.click(within(section).getByRole("button", { name: "Place" }));

  expect(markersAt("Anna")).toEqual([]);
});
