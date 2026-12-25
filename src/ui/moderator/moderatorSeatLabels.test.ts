// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import type { Seat } from "../../table/game";
import { shownTeam } from "../table/shownTeam";
import { toldRole } from "../table/toldRole";
import { moderatorSeatLabels } from "./moderatorSeatLabels";

const pair = islandPair();
const roleOf = (id: string) => pair.roleSet.roles.find((role) => role.id === id)!;

test("the Moderator sees True Role, Team, differing Believed Role, absence and Markers", () => {
  const anna: Seat = {
    id: "s1",
    playerName: "Anna",
    trueRole: "muddled-cooper",
    team: "wreckers",
    believedTeam: "islanders",
    believedRole: "tide-reader",
    markers: [{ id: 1, text: { de: "Verwirrt", en: "Muddled" } }, { id: 2, text: "Owes a favour" }],
  };

  const labels = moderatorSeatLabels(pair, anna, false, "en");

  expect(labels).toEqual({
    role: "Muddled Cooper",
    team: shownTeam(pair.rulebook.teams, "wreckers", "en"),
    told: [toldRole(roleOf("muddled-cooper"), "wreckers", pair.rulebook, "en")],
    notes: ["believes Tide Reader", "offline"],
    tags: [{ id: 1, text: "Muddled" }, { id: 2, text: "Owes a favour" }],
  });
});

test("a connected Seat that believes its True Role has no notes", () => {
  const ben: Seat = {
    id: "s2", playerName: "Ben", trueRole: "lantern-thief", believedRole: "lantern-thief",
  };

  const labels = moderatorSeatLabels(pair, ben, true, "en");

  const told = [toldRole(roleOf("lantern-thief"), undefined, pair.rulebook, "en")];
  expect(labels).toEqual({ role: "Lantern Thief", told, notes: [], tags: [] });
});
