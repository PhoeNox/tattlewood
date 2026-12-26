// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { flushSync } from "svelte";
import { expect, onTestFinished, test } from "vitest";
import { emptyGame, type Game } from "../../table/game";
import { newGame } from "../../table/newGame";
import { theModerator } from "../../table/person";
import { deleteSeat, giveSeat } from "../../table/seats";
import type { RunningTalk } from "../../talk/talks";
import { OpenAtSeats } from "./openAtSeats.svelte";

const seated: Game = {
  ...emptyGame,
  seats: [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }],
};
const talk: RunningTalk = { id: "t1", people: ["s1", "s3"] };

/** A page whose person is in a Private Talk already. */
function openPage() {
  let page = $state.raw<Game & { ownTalk?: RunningTalk }>({ ...seated, ownTalk: talk });
  let open!: OpenAtSeats<"role" | "notes">;
  const leave = $effect.root(() => {
    open = new OpenAtSeats(() => page);
  });
  onTestFinished(leave);
  flushSync();
  const change = (changes: Partial<typeof page>) => {
    page = { ...page, ...changes };
    flushSync();
  };
  return { open, change };
}

const stays = { menu: "s1", dialog: "s1", draft: "Claims the" };

test.each<[string, Partial<Game & { ownTalk?: RunningTalk }>, object]>([
  [
    "someone joins the Private Talk",
    { ownTalk: { ...talk, people: ["s1", "s3", "s2"] } },
    { ...stays, menu: undefined, dialog: undefined },
  ],
  [
    "another Private Talk begins",
    { ownTalk: { ...talk, id: "t2" } },
    { ...stays, menu: undefined, dialog: undefined },
  ],
  ["someone leaves the Private Talk", { ownTalk: { ...talk, people: ["s1"] } }, stays],
  ["a new game begins", newGame(seated), { menu: "s1" }],
  ["the Seat is deleted", deleteSeat(seated, { type: "deleteSeat", seat: "s1" }), {}],
  ["the Seat is given to someone else", giveSeat(seated, "s1", "Finn"), {}],
  ["another Seat is given to someone else", giveSeat(seated, "s2", "Finn"), stays],
])("what is open and typed at a Seat when %s", (_, changes, expected) => {
  const { open, change } = openPage();
  open.toggleMenu("s1");
  open.openDialog("notes", "s1");
  open.draft = "Claims the";

  change(changes);

  const { menu } = open;
  const dialog = open.seatOf("notes");
  open.openDialog("notes", "s1");
  expect({ menu, dialog, draft: open.draft }).toEqual(expected);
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
