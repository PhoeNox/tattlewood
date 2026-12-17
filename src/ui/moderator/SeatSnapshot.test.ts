// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import ModeratorScreen from "./ModeratorScreen.svelte";

beforeEach(() => currentLanguage.choose("en"));

function dealtTable() {
  const storage = emptyGameStorage();
  storage.keepGame({
    ...emptyGame,
    ...islandPair(),
    phase: { kind: "night", number: 2 },
    seats: [
      { id: "s1", playerName: "Anna", trueRole: "net-mender" },
      { id: "s2", playerName: "Ben", trueRole: "lantern-thief" },
    ],
    rolesDealtOut: true,
  });
  render(ModeratorScreen, { room: inMemoryRoom().host(), storage });
  return storage;
}

async function select(name: string) {
  const circle = screen.getByRole("list", { name: "Seats" });
  await userEvent.click(within(circle).getByRole("button", { name: new RegExp(name) }));
}

function section(): HTMLElement {
  return screen.getByRole("region", { name: "Snapshot" });
}

test("the Moderator confirms the name of the receiver before a Snapshot is sent", async () => {
  const user = userEvent.setup();
  const storage = dealtTable();
  await select("Ben");

  await user.click(within(section()).getByRole("button", { name: "Send Snapshot" }));
  expect(within(section()).getByText("Really send it to Ben?")).toBeInTheDocument();
  await user.click(within(section()).getByRole("button", { name: "Cancel" }));
  expect(storage.game()?.seats[1].snapshot).toBeUndefined();

  await user.click(within(section()).getByRole("button", { name: "Send Snapshot" }));
  await user.click(within(section()).getByRole("button", { name: "Send to Ben" }));

  expect(storage.game()?.seats.map((seat) => seat.snapshot?.phase))
    .toEqual([undefined, { kind: "night", number: 2 }]);
  expect(within(section()).getByText(/^Holds a Snapshot from Night 2, /)).toBeInTheDocument();
  expect(within(section()).getByRole("button", { name: "Send a new Snapshot" })).toBeInTheDocument();
});

test("a question begun for one Seat is not carried over to the next", async () => {
  const user = userEvent.setup();
  dealtTable();
  await select("Ben");
  await user.click(within(section()).getByRole("button", { name: "Send Snapshot" }));

  await select("Anna");

  expect(within(section()).queryByRole("button", { name: /Send to/ })).not.toBeInTheDocument();
});
