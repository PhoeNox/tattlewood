// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { isStillSeated, occupantsOf, type Occupant } from "./occupant";

const seats = [{ id: "s1" }, { id: "s2", handOvers: 2 }];

test.each<[string, Occupant, boolean]>([
  ["the same person", { seat: "s2", handOvers: 2 }, true],
  ["the one before a hand-over", { seat: "s2", handOvers: 1 }, false],
  ["the one after a hand-over not heard of yet", { seat: "s2", handOvers: 3 }, false],
  ["someone whose Seat was deleted", { seat: "s3" }, false],
  ["the first person, with a count only here", { seat: "s1", handOvers: 0 }, true],
  ["the first person, without a count", { seat: "s1" }, true],
  ["the first person after a hand-over, without a count", { seat: "s2" }, false],
])("whether %s still has the Seat", (_, occupant, expected) => {
  const occupants = occupantsOf(seats);

  expect(isStillSeated(occupants, occupant)).toBe(expected);
});
