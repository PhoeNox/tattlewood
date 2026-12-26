// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGame, type Game, type Seat } from "../../table/game";
import type { ModeratorAction } from "../../table/moderatorAction";
import { applying } from "../../table/moderatorAction.fixtures";
import { shownTeam } from "../table/shownTeam";
import { toldRole } from "../table/toldRole";
import { seatForModerator } from "./seatForModerator";

const pair = islandPair();
const game: Game = { ...emptyGame, ...pair };
const roleOf = (id: string) => pair.roleSet.roles.find((role) => role.id === id)!;

test("the Moderator sees True Role, Team, differing Believed Role, Pending Death, absence and Markers", () => {
  const anna: Seat = {
    id: "s1",
    playerName: "Anna",
    trueRole: "muddled-cooper",
    team: "wreckers",
    believedTeam: "islanders",
    believedRole: "tide-reader",
    life: "pendingDeath",
    markers: [{ id: 1, text: { de: "Verwirrt", en: "Muddled" } }, { id: 2, text: "Owes a favour" }],
  };

  const shown = seatForModerator(game, anna, 0, false, "en");

  expect(shown).toEqual({
    playerName: "Anna",
    life: "pendingDeath",
    canVote: true,
    hasVoted: false,
    absent: true,
    role: "Muddled Cooper",
    team: shownTeam(pair.rulebook.teams, "wreckers", "en"),
    told: [toldRole(roleOf("muddled-cooper"), "wreckers", pair.rulebook, "en")],
    notes: ["believes Tide Reader", "offline"],
    tags: [
      { id: 1, text: "Muddled", removeName: "Remove Marker Muddled" },
      { id: 2, text: "Owes a favour", removeName: "Remove Marker Owes a favour" },
    ],
    addTagName: "Add a Marker to Anna",
  });
});

test("a connected Seat that believes its True Role has no notes", () => {
  const ben: Seat = {
    id: "s2", playerName: "Ben", trueRole: "lantern-thief", believedRole: "lantern-thief",
  };

  const shown = seatForModerator(game, ben, 0, true, "en");

  const told = [toldRole(roleOf("lantern-thief"), undefined, pair.rulebook, "en")];
  expect(shown).toMatchObject({ role: "Lantern Thief", told, notes: [], tags: [], absent: false });
});

test("a dead Seat whose last vote is spent cannot vote", () => {
  const dora: Seat = { id: "s1", playerName: "Dora", life: "dead", lastVoteTaken: true };
  const withLastVotes = { ...game, seats: [dora] };

  const shown = seatForModerator(withLastVotes, dora, 0, true, "en");

  expect(shown).toMatchObject({ life: "dead", canVote: false });
});

test("a Seat shows its part and its hand, and during the Vote its vote by weight, with the Role at the name", () => {
  const seats: Seat[] = [
    { id: "s1", playerName: "Anna", trueRole: "tide-reader" },
    { id: "s2", playerName: "Ben" },
    { id: "s3", playerName: "Clara" },
  ];
  const actions: ModeratorAction[] = [
    { type: "nominate", nominator: "s1", nominee: "s2" },
    { type: "changeVote", nomination: 0, seat: "s1", raised: true, weight: 3 },
    { type: "changeVote", nomination: 0, seat: "s2", raised: true },
  ];
  const day: Game = { ...game, seats, rolesShown: true, phase: { kind: "day", number: 1 } };
  const entered = applying(day, actions);
  const voting = applying(entered, [{ type: "startVote", pace: 1000, start: 0 }]);
  const closed = applying(voting, [{ type: "closeVote" }]);
  const shownIn = (shownGame: Game, now: number) => shownGame.seats.map((seat) => {
    const { part, hasVoted, vote, notes } = seatForModerator(shownGame, seat, now, true, "en");
    return [part, hasVoted, vote, notes];
  });

  // Ben is nominated, so the Pointer reaches Clara 4 seconds after the start, then Anna and Ben
  const beforeVote = shownIn(entered, 0);
  const atStart = shownIn(voting, 0);
  const atAnna = shownIn(voting, 5_000);
  const atBen = shownIn(voting, 6_000);
  const afterVote = shownIn(closed, 7_000);

  expect(beforeVote).toEqual([
    ["nominator", false, undefined, []],
    ["nominee", false, undefined, []],
    [undefined, false, undefined, []],
  ]);
  expect(atStart).toEqual([
    ["nominator", true, "raised", ["Tide Reader"]],
    ["nominee", true, "raised", []],
    [undefined, false, "undecided", []],
  ]);
  expect(atAnna.map(([, , vote]) => vote)).toEqual([3, "raised", "none"]);
  expect(atBen.map(([, , vote]) => vote)).toEqual([3, 4, "none"]);
  expect(afterVote).toEqual([
    [undefined, false, undefined, []],
    [undefined, false, undefined, []],
    [undefined, false, undefined, []],
  ]);
});
