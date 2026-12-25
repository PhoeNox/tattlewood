// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { noNotes, type PrivateNotes } from "../../table/privateNotes";
import { publicRoleSet } from "../../table/roleView";
import { shownTeam } from "../table/shownTeam";
import { toldRole } from "../table/toldRole";
import { playerSeatLabels } from "./playerSeatLabels";

const game: Game = {
  ...emptyGame,
  ...islandPair(),
  seats: [
    {
      id: "s1",
      playerName: "Anna",
      trueRole: "muddled-cooper",
      team: "islanders",
      believedRole: "tide-reader",
      believedTeam: "wreckers",
    },
    {
      id: "s2",
      playerName: "Ben",
      trueRole: "lantern-thief",
      team: "wreckers",
      believedRole: "lantern-thief",
    },
    { id: "s3", playerName: "Clara" },
  ],
  rolesShown: true,
};

const [me, quiet, loud] = ["Me", "Quiet", "Loud"].map((text) => ({ id: 1, text }));

const notesOnEverySeat: PrivateNotes = {
  guesses: { s1: "goat-keeper", s2: "net-mender", s3: "kelp-farmer" },
  notes: { s1: [me], s2: [quiet], s3: [loud] },
  bluffs: { s1: "pebble-painter" },
};

test("a Player sees revealed Roles and Teams before their own Seat, and that before a Guess", () => {
  const view = viewFor(game, "s1", 0);
  const revealedView = viewFor({ ...game, everythingRevealed: true }, "s1", 0);
  const own = playerSeatLabels(view, notesOnEverySeat, "s1", "en");
  const other = playerSeatLabels(view, notesOnEverySeat, "s2", "en");
  const ownRevealed = playerSeatLabels(revealedView, notesOnEverySeat, "s1", "en");
  const otherRevealed = playerSeatLabels(revealedView, notesOnEverySeat, "s2", "en");
  const withoutRole = playerSeatLabels(revealedView, notesOnEverySeat, "s3", "en");

  const { rulebook, roleSet } = islandPair();
  const { teams } = rulebook;
  const told = (id: string, team: string) => {
    const role = publicRoleSet(roleSet, rulebook).roles.find((other) => other.id === id)!;
    return toldRole(role, team, rulebook, "en");
  };
  const toldGuess = { ...told("net-mender", "islanders"), remark: "Your Guess" };
  const toldOwn = { ...told("tide-reader", "wreckers"), remark: "Your Role" };
  const toldBluff = { ...told("pebble-painter", "islanders"), remark: "Your Bluff" };
  const islanders = shownTeam(teams, "islanders", "en");
  const wreckers = shownTeam(teams, "wreckers", "en");
  expect(own).toEqual({
    role: toldBluff.name,
    team: islanders,
    isNoted: true,
    caption: "Bluff",
    told: [toldOwn, toldBluff],
    notes: ["Tide Reader", "you"],
    tags: [me],
  });
  expect(other).toEqual({
    role: "Net Mender?",
    team: islanders,
    isNoted: true,
    told: [toldGuess],
    notes: [],
    tags: [quiet],
  });
  expect(ownRevealed).toEqual({
    role: "Muddled Cooper",
    team: islanders,
    told: [told("muddled-cooper", "islanders")],
    notes: ["believes Tide Reader", "Islanders", "you"],
    tags: [me],
  });
  expect(otherRevealed).toEqual({
    role: "Lantern Thief",
    team: wreckers,
    told: [told("lantern-thief", "wreckers")],
    notes: ["Wreckers"],
    tags: [quiet],
  });
  expect(withoutRole).toEqual({ role: undefined, told: [], notes: [], tags: [loud] });
});

test("a Seat the Player noted nothing for shows neither Role nor notes", () => {
  const view = viewFor(game, "s1", 0);

  const labels = playerSeatLabels(view, noNotes, "s2", "en");

  expect(labels).toEqual({ role: undefined, told: [], notes: [] });
});
