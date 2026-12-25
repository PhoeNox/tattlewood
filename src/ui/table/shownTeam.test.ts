// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import type { Team } from "../../content/rulebook";
import { shownTeam } from "./shownTeam";

const numbers = Array.from({ length: 12 }, (_, index) => index + 1);
const teams: Team[] = numbers.map((number) => ({ id: `team-${number}`, name: `Team ${number}` }));

test("each of many Teams has another pair of colour and mark, and the first ones share neither", () => {
  const shown = teams.map(({ id }) => shownTeam(teams, id, "en")!);

  const pairs = new Set(shown.map(({ colour, mark }) => `${colour} ${mark}`));
  expect(pairs.size).toBe(12);
  const first = shown.slice(0, 6);
  expect(new Set(first.map(({ colour }) => colour)).size).toBe(6);
  expect(new Set(first.map(({ mark }) => mark)).size).toBe(6);
});

test("colour and mark follow from the place among the Teams, not from the Team", () => {
  const [first, second] = teams;

  const { colour, mark } = shownTeam([first, second], first.id, "en")!;

  expect(shownTeam([second, first], second.id, "en")).toEqual({ name: "Team 2", colour, mark });
});

test("a Seat without a Team shows none", () => {
  expect(shownTeam(teams, undefined, "en")).toBeUndefined();
});
