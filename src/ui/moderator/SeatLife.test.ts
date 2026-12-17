// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom";
import { emptyGameStorage, playerOf } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import ModeratorScreen from "./ModeratorScreen.svelte";

beforeEach(() => currentLanguage.choose("en"));

function seat(name: string): HTMLElement {
  const circle = screen.getByRole("list", { name: "Seats" });
  return within(circle).getByRole("button", { name: new RegExp(`^${name}`) });
}

test("the Moderator marks a death in secret, reveals it and brings the Player back", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  render(ModeratorScreen, { room: room.host(), storage: emptyGameStorage() });
  const anna = playerOf(room.join(), "Anna");
  playerOf(room.join(), "Ben");
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));
  await user.click(await screen.findByRole("button", { name: "Give Ben a Seat" }));
  const annaSees = () => get(anna.view)?.seats.map(({ playerName, alive }) => [playerName, alive]);
  expect(screen.queryByRole("region", { name: "Pending Deaths" })).toBeNull();

  await user.click(seat("Ben"));
  await user.click(screen.getByRole("button", { name: "Pending Death" }));

  expect(screen.getByRole("button", { name: "Pending Death" })).toHaveAttribute("aria-pressed", "true");
  expect(within(seat("Ben")).getByText("death pending")).toBeVisible();
  const pending = within(screen.getByRole("region", { name: "Pending Deaths" }));
  await vi.waitFor(() => expect(annaSees()).toEqual([["Anna", true], ["Ben", true]]));

  await user.click(pending.getByRole("button", { name: "Reveal the death of Ben" }));

  expect(screen.queryByRole("region", { name: "Pending Deaths" })).toBeNull();
  expect(within(seat("Ben")).getByText("dead")).toBeVisible();
  expect(screen.getByRole("button", { name: "Dead" })).toHaveAttribute("aria-pressed", "true");
  await vi.waitFor(() => expect(annaSees()).toEqual([["Anna", true], ["Ben", false]]));

  await user.click(screen.getByRole("button", { name: "Alive" }));

  expect(within(seat("Ben")).queryByText("dead")).toBeNull();
  await vi.waitFor(() => expect(annaSees()).toEqual([["Anna", true], ["Ben", true]]));
});
