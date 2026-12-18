// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import type { Seat } from "../../table/game";
import { moderatorSeatLabels } from "./moderatorSeatLabels";

const { roleSet } = islandPair();

test("the Moderator sees True Role, differing Believed Role, absence and Markers", () => {
  const anna: Seat = {
    id: "s1",
    playerName: "Anna",
    trueRole: "muddled-cooper",
    believedRole: "tide-reader",
    markers: [{ id: 1, text: { de: "Verwirrt", en: "Muddled" } }, { id: 2, text: "Owes a favour" }],
  };

  const labels = moderatorSeatLabels(roleSet, anna, false, "en");

  expect(labels).toEqual({
    role: "Muddled Cooper",
    notes: ["believes Tide Reader", "offline"],
    markers: ["Muddled", "Owes a favour"],
  });
});

test("a connected Seat that believes its True Role has no notes", () => {
  const ben: Seat = {
    id: "s2", playerName: "Ben", trueRole: "lantern-thief", believedRole: "lantern-thief",
  };

  const labels = moderatorSeatLabels(roleSet, ben, true, "en");

  expect(labels).toEqual({ role: "Lantern Thief", notes: [], markers: [] });
});
