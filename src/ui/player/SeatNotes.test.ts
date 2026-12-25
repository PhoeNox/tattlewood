// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { newGame } from "../../table/newGame";
import { viewFor } from "../../table/playerView";
import { currentLanguage } from "../currentLanguage.svelte";
import { discOf } from "../table/disc.fixtures";
import { openDrawer } from "../table/drawers.fixtures";
import { openSeatMenu } from "../table/seatMenu.fixtures";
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

function plus(playerName: string): HTMLElement {
  return screen.getByRole("button", { name: `Add a note for ${playerName}` });
}

async function addNotes(user: UserEvent, playerName: string, ...texts: string[]): Promise<void> {
  for (const text of texts) {
    await user.click(plus(playerName));
    const dialog = within(screen.getByRole("dialog", { name: `Note for ${playerName}` }));
    await user.type(dialog.getByRole("textbox", { name: "New note" }), `${text}{Enter}`);
  }
}

/** The tags at the Seat, by what is written on them. */
function tagsAt(playerName: string): (string | undefined)[] {
  return within(seatOf(playerName)).queryAllByRole("listitem")
    .map((item) => within(item).getByRole("button").textContent.trim());
}

function notesDrawer() {
  return within(screen.getByRole("region", { name: "Notes" }));
}

/** What the drawer lists, each Seat with its name before its notes. */
function listed(): (string | null)[][] {
  return notesDrawer().queryAllByRole("group").map((seat) => [
    within(seat).getByRole("heading").textContent,
    ...within(seat).getAllByRole("listitem").map((note) => note.textContent),
  ]);
}

test("a Player notes a Guess and short notes for other Seats, shown at those Seats", async () => {
  const user = userEvent.setup();
  const { rerender, noted } = renderNoting(viewFor(game, "s1", 0));
  await openSeatMenu(user, "Anna");
  expect(screen.getByText(/^Click a disc to note a Guess/)).toBeVisible();

  await user.click(discOf("Ben"));
  const dialog = within(screen.getByRole("dialog", { name: "Who is Ben?" }));
  expect(dialog.getByText("Only you see this. It stays in your browser.")).toBeVisible();
  await user.click(dialog.getByRole("button", { name: "Lantern Thief" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(plus("Ben"));
  const forBen = within(screen.getByRole("dialog", { name: "Note for Ben" }));
  expect(forBen.getByText("Only you see them. They stay in your browser.")).toBeVisible();
  await user.keyboard("{Escape}");
  await addNotes(user, "Ben", "Claims the lantern", "Was awake");
  await addNotes(user, "Clara", "Quiet");

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(noted()).toEqual({
    guesses: { s2: "lantern-thief" },
    notes: {
      s2: [{ id: 1, text: "Claims the lantern" }, { id: 2, text: "Was awake" }],
      s3: [{ id: 1, text: "Quiet" }],
    },
  });
  expect(within(seatOf("Ben")).getByText("Lantern Thief?")).toBeVisible();
  expect(tagsAt("Ben")).toEqual(["Claims the lantern", "Was awake"]);
  await openDrawer("Notes");
  expect(notesDrawer().getByText("Only you see them. They stay in your browser.")).toBeVisible();
  const bothSeats = [["Ben", "Claims the lantern", "Was awake"], ["Clara", "Quiet"]];
  expect(listed()).toEqual(bothSeats);
  expect(notesDrawer().queryByRole("textbox")).toBeNull();

  const reordered = { ...game, seats: [seats[1], seats[2], seats[0]] };
  await rerender({ view: viewFor(reordered, "s1", 0) });

  expect(within(seatOf("Ben")).getByText("Lantern Thief?")).toBeVisible();
  expect(tagsAt("Ben")).toEqual(["Claims the lantern", "Was awake"]);
  expect(listed()).toEqual(bothSeats);
  expect(within(seatOf("Clara")).queryByText(/\?/)).toBeNull();
  expect(tagsAt("Anna")).toEqual([]);
});

test("a Player removes short notes at the Seat, by a tag or in the dialog", async () => {
  const user = userEvent.setup();
  renderNoting(viewFor(game, "s1", 0));
  await openDrawer("Notes");
  expect(notesDrawer().getByText("The plus at a Seat adds one.")).toBeVisible();
  await addNotes(user, "Anna", "I said Net Mender");
  await addNotes(user, "Ben", "First", "Second", "Third");
  expect(tagsAt("Ben")).toEqual(["First", "+2 Second, Third"]);

  await user.click(screen.getByRole("button", { name: "Remove note First" }));
  await user.click(screen.getByRole("button", { name: "Remove note Third" }));

  expect(tagsAt("Ben")).toEqual(["Second"]);
  expect(listed()).toEqual([["Anna", "I said Net Mender"], ["Ben", "Second"]]);

  await user.click(plus("Anna"));
  const placed = within(screen.getByRole("group", { name: "On this Seat" }));
  await user.click(placed.getByRole("button", { name: "Remove note I said Net Mender" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(tagsAt("Anna")).toEqual([]);
  expect(listed()).toEqual([["Ben", "Second"]]);
});

test("a half-typed note is offered again at its Seat until added or the game is cleared", async () => {
  const user = userEvent.setup();
  const { rerender } = renderNoting(viewFor(game, "s1", 0));
  const field = () => screen.getByRole("textbox", { name: "New note" });
  await user.click(plus("Ben"));
  await user.type(field(), "Claims the");
  await user.keyboard("{Escape}");
  await user.click(plus("Clara"));
  expect(field()).toHaveValue("");
  await user.keyboard("{Escape}");

  await user.click(plus("Ben"));
  expect(field()).toHaveValue("Claims the");
  await user.type(field(), " lantern{Enter}");

  expect(tagsAt("Ben")).toEqual(["Claims the lantern"]);
  await user.click(plus("Ben"));
  expect(field()).toHaveValue("");
  await user.type(field(), "Was awake");
  await user.keyboard("{Escape}");
  await rerender({ view: viewFor(newGame(game), "s1", 0) });
  await user.click(plus("Ben"));
  expect(field()).toHaveValue("");
});

test("the Seats of a Player have neither the Moderator's Markers nor a plus to add one", () => {
  const sheltered = { id: 1, text: "Sheltered" };
  const marked = { ...game, seats: seats.map((seat) => ({ ...seat, markers: [sheltered] })) };

  renderNoting(viewFor(marked, "s1", 0));

  expect(screen.queryByText("Sheltered")).toBeNull();
  expect(screen.queryByRole("button", { name: /Marker/ })).toBeNull();
});
