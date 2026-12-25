// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { writable } from "../../session/readable";
import { emptyGame, type Game } from "../../table/game";
import type { ModeratorAction } from "../../table/moderatorAction";
import { deleteSeat, giveSeat } from "../../table/seats";
import { NominationEntry } from "./nominationEntry.svelte";

const seated: Game = {
  ...emptyGame,
  seats: [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }],
};

test.each([
  ["deleted", deleteSeat(seated, { type: "deleteSeat", seat: "s1" }), []],
  ["given to someone else", giveSeat(seated, "s1", "Finn"), []],
  ["still there", deleteSeat(seated, { type: "deleteSeat", seat: "s2" }), ["nominate"]],
])("a nomination begun at a Seat that is %s by now", (_, changed, expected) => {
  const game = writable(seated);
  const acted: ModeratorAction[] = [];
  const entry = new NominationEntry(game, (action) => acted.push(action));
  entry.start(seated.seats[0]);

  game.set(changed);
  entry.pick("s3");

  expect(acted.map(({ type }) => type)).toEqual(expected);
});
