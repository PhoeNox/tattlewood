// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { roleTypeCounts } from "./roleCounts";

function countsOf(seatCount: number, chosen: string[]) {
  const { rulebook, roleSet } = islandPair();
  return roleTypeCounts(rulebook, roleSet, seatCount, chosen)
    .map(({ roleType, suggested, chosen }) => [roleType.id, suggested, chosen]);
}

test("each Role Type shows the suggestion for the number of Seats and how many are chosen", () => {
  const chosen = ["tide-reader", "net-mender", "tide-reader", "lantern-thief", "muddled-cooper"];

  expect(countsOf(6, chosen)).toEqual([
    ["resident", 3, 3],
    ["oddity", 1, 1],
    ["accomplice", 1, 0],
    ["ringleader", 1, 1],
  ]);
});

test("without a suggestion for the number of Seats only the chosen ones are counted", () => {
  expect(countsOf(4, ["false-pilot"])).toEqual([
    ["resident", undefined, 0],
    ["oddity", undefined, 0],
    ["accomplice", undefined, 1],
    ["ringleader", undefined, 0],
  ]);
});
