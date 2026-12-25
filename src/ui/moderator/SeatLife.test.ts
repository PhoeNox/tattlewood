// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage, playerOf } from "../../session/sessions.fixtures";
import { emptyGame } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer } from "../table/drawers.fixtures";
import { openSeatMenu } from "../table/seatMenu.fixtures";
import { renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function seat(name: string): HTMLElement {
  const circle = screen.getByRole("list", { name: "Seats" });
  return within(circle).getByRole("button", { name: new RegExp(`^${name}`) });
}

test("a double click reveals only the death clicked, not the one that moves up under the pointer", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame({
    ...emptyGame,
    seats: [
      { id: "s1", playerName: "Anna", life: "pendingDeath" },
      { id: "s2", playerName: "Ben", life: "pendingDeath" },
    ],
  });
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("Game");
  const pending = within(screen.getByRole("region", { name: "Pending Deaths" }));
  const anna = pending.getByRole("button", { name: "Reveal the death of Anna" });
  const ben = pending.getByRole("button", { name: "Reveal the death of Ben" });

  await user.pointer([
    { keys: "[MouseLeft]", target: anna },
    { keys: "[MouseLeft]", target: ben },
  ]);

  expect(within(seat("Anna")).getByText("dead")).toBeVisible();
  expect(within(seat("Ben")).getByText("Pending Death")).toBeVisible();
});

test("the Moderator marks a death in secret, reveals it and brings the Player back", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const anna = playerOf(room.join(), "Anna");
  playerOf(room.join(), "Ben");
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));
  await user.click(await screen.findByRole("button", { name: "Give Ben a Seat" }));
  const annaSees = () => get(anna.view)?.seats.map(({ playerName, alive }) => [playerName, alive]);
  expect(screen.queryByRole("region", { name: "Pending Deaths" })).toBeNull();

  await user.click(seat("Ben"));
  await user.click(screen.getByRole("button", { name: "Pending Death" }));

  expect(screen.getByRole("button", { name: "Pending Death" })).toHaveAttribute("aria-pressed", "true");
  expect(within(seat("Ben")).getByText("Pending Death")).toBeVisible();
  await openDrawer("Game");
  const pending = within(screen.getByRole("region", { name: "Pending Deaths" }));
  await vi.waitFor(() => expect(annaSees()).toEqual([["Anna", true], ["Ben", true]]));

  await user.click(pending.getByRole("button", { name: "Reveal the death of Ben" }));

  expect(screen.queryByRole("region", { name: "Pending Deaths" })).toBeNull();
  expect(within(seat("Ben")).getByText("dead")).toBeVisible();
  await openSeatMenu(user, "Ben");
  expect(screen.getByRole("button", { name: "Dead" })).toHaveAttribute("aria-pressed", "true");
  await vi.waitFor(() => expect(annaSees()).toEqual([["Anna", true], ["Ben", false]]));

  await user.click(screen.getByRole("button", { name: "Alive" }));

  expect(within(seat("Ben")).queryByText("dead")).toBeNull();
  await vi.waitFor(() => expect(annaSees()).toEqual([["Anna", true], ["Ben", true]]));
});
