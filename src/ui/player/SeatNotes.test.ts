// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { currentLanguage } from "../currentLanguage.svelte";
import { discOf } from "../table/disc.fixtures";
import { openDrawer } from "../table/drawers.fixtures";
import { renderNoting } from "./playerScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

const seats = [
  { id: "s1", playerName: "Anna", trueRole: "tide-reader", believedRole: "tide-reader" },
  { id: "s2", playerName: "Ben", trueRole: "lantern-thief", believedRole: "lantern-thief" },
  { id: "s3", playerName: "Clara", trueRole: "net-mender", believedRole: "net-mender" },
];
const game: Game = { ...emptyGame, ...islandPair(), seats, rolesShown: true };

function seatOf(playerName: string): HTMLElement {
  const circle = within(screen.getByRole("list", { name: "Seats" }));
  const seat = circle.getAllByRole("listitem").find((item) => within(item).queryByText(playerName));
  if (seat === undefined) throw new Error(`no Seat of ${playerName}`);
  return seat;
}

test("a Player notes a Guess and a note for another Seat, both shown at that Seat", async () => {
  const { rerender, noted } = renderNoting(viewFor(game, "s1", 0));
  await openDrawer("Seat");
  expect(screen.getByText(/^Click a disc to note a Guess/)).toBeVisible();

  await userEvent.click(discOf("Ben"));
  const dialog = within(screen.getByRole("dialog", { name: "Who is Ben?" }));
  expect(dialog.getByText("Only you see this. It stays in your browser.")).toBeVisible();
  await userEvent.click(dialog.getByRole("button", { name: "Lantern Thief" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await openDrawer("Notes");
  await userEvent.type(screen.getByRole("textbox", { name: "Ben" }), "Quiet");

  expect(noted()).toEqual({ guesses: { s2: "lantern-thief" }, notes: { s2: "Quiet" } });
  expect(within(seatOf("Ben")).getByText("Lantern Thief?")).toBeVisible();
  expect(within(seatOf("Ben")).getByText("note")).toBeVisible();

  const reordered = { ...game, seats: [seats[1], seats[2], seats[0]] };
  await rerender({ view: viewFor(reordered, "s1", 0) });

  expect(within(seatOf("Ben")).getByText("Lantern Thief?")).toBeVisible();
  expect(within(seatOf("Clara")).queryByText(/\?|note/)).toBeNull();
  expect(within(seatOf("Anna")).queryByText(/\?|note/)).toBeNull();
});

test("the Seats of a Player have neither the Moderator's Markers nor a plus to add one", () => {
  const sheltered = { id: 1, text: "Sheltered" };
  const marked = { ...game, seats: seats.map((seat) => ({ ...seat, markers: [sheltered] })) };

  renderNoting(viewFor(marked, "s1", 0));

  expect(screen.queryByText("Sheltered")).toBeNull();
  expect(screen.queryByRole("button", { name: /Marker/ })).toBeNull();
});
