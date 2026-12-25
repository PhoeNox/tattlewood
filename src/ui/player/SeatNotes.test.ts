// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { changeNotes, noNotes, type NoteChange } from "../../table/privateNotes";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer } from "../table/drawers.fixtures";
import { renderPlayer } from "./playerScreen.fixtures";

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
  let notes = noNotes;
  const onnote = (change: NoteChange) => {
    notes = changeNotes(notes, change);
    void rerender({ notes });
  };
  const { rerender } = renderPlayer({ view: viewFor(game, "s1", 0), notes, onnote });
  await openDrawer("Seat");
  expect(screen.getByText(/^Click another Seat to note a Guess/)).toBeVisible();

  await userEvent.click(within(seatOf("Ben")).getByRole("button", { name: /^Ben/ }));
  const ben = within(screen.getByRole("region", { name: "Ben" }));
  await userEvent.selectOptions(ben.getByLabelText("Your Guess"), "Lantern Thief");
  await openDrawer("Notes");
  await userEvent.type(screen.getByRole("textbox", { name: "Ben" }), "Quiet");

  expect(notes).toEqual({ guesses: { s2: "lantern-thief" }, notes: { s2: "Quiet" } });
  expect(within(seatOf("Ben")).getByText("Lantern Thief?")).toBeVisible();
  expect(within(seatOf("Ben")).getByText("note")).toBeVisible();

  const reordered = { ...game, seats: [seats[1], seats[2], seats[0]] };
  await rerender({ view: viewFor(reordered, "s1", 0) });

  expect(within(seatOf("Ben")).getByText("Lantern Thief?")).toBeVisible();
  expect(within(seatOf("Clara")).queryByText(/\?|note/)).toBeNull();
  expect(within(seatOf("Anna")).queryByText(/\?|note/)).toBeNull();
});
