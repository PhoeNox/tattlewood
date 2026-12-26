// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { flushSync } from "svelte";
import { expect, onTestFinished, test } from "vitest";
import { emptyGame, type Game } from "../../table/game";
import { newGame } from "../../table/newGame";
import { theModerator } from "../../table/person";
import { deleteSeat, giveSeat } from "../../table/seats";
import { OpenAtSeats } from "./openAtSeats.svelte";

const seated: Game = {
  ...emptyGame,
  seats: [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }],
};

function openPage() {
  let page = $state.raw(seated);
  let open!: OpenAtSeats<"role" | "notes">;
  const leave = $effect.root(() => {
    open = new OpenAtSeats(() => page);
  });
  onTestFinished(leave);
  flushSync();
  const change = (changed: Game) => {
    page = changed;
    flushSync();
  };
  return { open, change };
}

const allOpen = { menu: "s1", dialog: "s1" };
const typed = "Claims the";

test.each<[string, Game, Partial<typeof allOpen>, string?]>([
  ["a new game begins", newGame(seated), { menu: "s1" }],
  ["the Seat is deleted", deleteSeat(seated, { type: "deleteSeat", seat: "s1" }), {}],
  ["the Seat is given to someone else", giveSeat(seated, "s1", "Finn"), {}],
  ["another Seat is given to someone else", giveSeat(seated, "s2", "Finn"), allOpen, typed],
])("what is left at a Seat once %s, also when the earlier game is back", (
  _, changed, left, draftLeft,
) => {
  const { open, change } = openPage();
  const whatIsOpen = () => ({ menu: open.menu, dialog: open.seatOf("notes")?.id });
  open.toggleMenu("s1");
  open.openDialog("notes", "s1");
  open.draft = typed;

  change(changed);
  const atOnce = whatIsOpen();
  change(seated);
  const afterReturn = whatIsOpen();

  open.openDialog("notes", "s1");
  expect(atOnce).toEqual(left);
  expect(afterReturn).toEqual(left);
  expect(open.draft).toBe(draftLeft);
});

test("each dialog has a draft of its own at each Seat, which stays when it is closed", () => {
  const { open } = openPage();
  open.openDialog("notes", "s1");
  open.draft = "Claims the";
  open.closeDialog();
  expect(open.seatOf("notes")).toBeUndefined();

  open.openDialog("notes", "s2");
  expect(open.draft).toBeUndefined();
  open.openDialog("role", "s1");
  expect(open.seatOf("notes")).toBeUndefined();
  expect(open.draft).toBeUndefined();

  open.openDialog("notes", "s1");
  expect(open.draft).toBe("Claims the");
});

test("the menu of the Moderator has no Seat that could end it", () => {
  const { open, change } = openPage();
  open.toggleMenu(theModerator);

  change(giveSeat(seated, "s1", "Finn"));
  expect(open.menu).toBe(theModerator);

  open.toggleMenu(theModerator);
  expect(open.menu).toBeUndefined();
});
