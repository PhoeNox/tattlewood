// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGame, type Game, type SeatId } from "../../table/game";
import type { ModeratorAction } from "../../table/moderatorAction";
import { applying } from "../../table/moderatorAction.fixtures";
import { viewFor, type PlayerView } from "../../table/playerView";
import { noNotes, type PrivateNotes } from "../../table/privateNotes";
import { publicRoleSet } from "../../table/roleView";
import { seenFrom } from "../../table/viewAt.fixtures";
import { shownTeam } from "../table/shownTeam";
import { toldRole } from "../table/toldRole";
import { seatForPlayer } from "./seatForPlayer";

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
const [myTag, quietTag, loudTag] = [me, quiet, loud]
  .map((note) => ({ ...note, removeName: `Remove note ${note.text}` }));

const notesOnEverySeat: PrivateNotes = {
  guesses: { s1: "goat-keeper", s2: "net-mender", s3: "kelp-farmer" },
  notes: { s1: [me], s2: [quiet], s3: [loud] },
  bluffs: { s1: "pebble-painter" },
};

/** What each Seat here has in common. */
function living(playerName: string) {
  const addTagName = `Add a note for ${playerName}`;
  return { playerName, life: "alive", canVote: true, hasVoted: false, addTagName };
}

function shownAt(view: PlayerView, id: SeatId, notes = noNotes) {
  const seat = view.seats.find((other) => other.id === id)!;
  return seatForPlayer(view, notes, seat, "en");
}

test("a Player sees revealed Roles and Teams before their own Seat, and that before a Guess", () => {
  const view = viewFor(game, "s1", 0);
  const revealedView = viewFor({ ...game, everythingRevealed: true }, "s1", 0);
  const own = shownAt(view, "s1", notesOnEverySeat);
  const other = shownAt(view, "s2", notesOnEverySeat);
  const ownRevealed = shownAt(revealedView, "s1", notesOnEverySeat);
  const otherRevealed = shownAt(revealedView, "s2", notesOnEverySeat);
  const withoutRole = shownAt(revealedView, "s3", notesOnEverySeat);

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
    ...living("Anna"),
    role: toldBluff.name,
    team: islanders,
    isNoted: true,
    caption: "Bluff",
    told: [toldOwn, toldBluff],
    notes: ["Tide Reader", "you"],
    tags: [myTag],
  });
  expect(other).toEqual({
    ...living("Ben"),
    role: "Net Mender?",
    team: islanders,
    isNoted: true,
    told: [toldGuess],
    notes: [],
    tags: [quietTag],
  });
  expect(ownRevealed).toEqual({
    ...living("Anna"),
    role: "Muddled Cooper",
    team: islanders,
    told: [told("muddled-cooper", "islanders")],
    notes: ["believes Tide Reader", "Islanders", "you"],
    tags: [myTag],
  });
  expect(otherRevealed).toEqual({
    ...living("Ben"),
    role: "Lantern Thief",
    team: wreckers,
    told: [told("lantern-thief", "wreckers")],
    notes: ["Wreckers"],
    tags: [quietTag],
  });
  expect(withoutRole).toEqual({ ...living("Clara"), told: [], notes: [], tags: [loudTag] });
});

test("a Seat the Player noted nothing for shows neither Role nor notes", () => {
  const view = viewFor(game, "s1", 0);

  const shown = shownAt(view, "s2");

  expect(shown).toEqual({ ...living("Ben"), told: [], notes: [], tags: [] });
});

test("a Player sees who is dead and still has a vote, but no Pending Death", () => {
  const actions: ModeratorAction[] = [
    { type: "changeLife", seat: "s2", life: "pendingDeath" },
    { type: "changeLife", seat: "s3", life: "dead" },
  ];
  const withDeaths = applying(game, actions);
  const withoutVote = applying(withDeaths, [{ type: "changeLastVote", seat: "s3", spent: true }]);
  const view = viewFor(withDeaths, "s1", 0);
  const viewWithoutVote = viewFor(withoutVote, "s1", 0);

  const pending = shownAt(view, "s2");
  const dead = shownAt(view, "s3");
  const deadWithoutVote = shownAt(viewWithoutVote, "s3");

  expect(pending).toMatchObject({ life: "alive" });
  expect(dead).toMatchObject({ life: "dead", canVote: true });
  expect(deadWithoutVote).toMatchObject({ life: "dead", canVote: false });
});

const day: Game = { ...game, phase: { kind: "day", number: 1 } };
/** Ben is nominated, and the hand of Anna counts three times. */
const nominated = applying(day, [
  { type: "nominate", nominator: "s1", nominee: "s2" },
  { type: "changeVote", nomination: 0, seat: "s1", raised: true, weight: 3 },
]);
const voting = applying(nominated, [{ type: "startVote", pace: 1000, start: 0 }]);

function signsIn(shownGame: Game, now: number) {
  const view = seenFrom(shownGame, "s1", now);
  return view.seats.map(({ id }) => {
    const { part, hasVoted, vote } = shownAt(view, id, notesOnEverySeat);
    return [part, hasVoted, vote];
  });
}

test("a Player sees parts, hands and votes until the Vote is closed, but no weight", () => {
  const closed = applying(voting, [{ type: "closeVote" }]);
  const byThemselves = applying(day, [{ type: "nominate", nominator: "s2", nominee: "s2" }]);

  const beforeVote = signsIn(nominated, 0);
  // the Pointer reaches Clara 4 seconds after the start, then Anna and Ben
  const atAnna = signsIn(voting, 5_000);
  const afterVote = signsIn(closed, 7_000);
  const [, selfNominated] = signsIn(byThemselves, 0);

  expect(beforeVote).toEqual([
    ["nominator", false, undefined], ["nominee", false, undefined], [undefined, false, undefined],
  ]);
  expect(atAnna).toEqual([
    ["nominator", true, 1], ["nominee", false, "undecided"], [undefined, false, "none"],
  ]);
  expect(afterVote).toEqual([
    [undefined, false, undefined], [undefined, false, undefined], [undefined, false, undefined],
  ]);
  expect(selfNominated).toEqual(["both", false, undefined]);
});

test("a winner ends what is shown of an open Nomination, and revealed Roles only its votes", () => {
  const won = applying(voting, [{ type: "chooseWinner", team: "islanders" }]);
  const revealed = applying(voting, [{ type: "revealEverything" }]);

  const afterWin = signsIn(won, 5_000);
  const afterReveal = signsIn(revealed, 5_000);

  expect(afterWin).toEqual([
    [undefined, false, undefined], [undefined, false, undefined], [undefined, false, undefined],
  ]);
  expect(afterReveal).toEqual([
    ["nominator", true, undefined], ["nominee", false, undefined], [undefined, false, undefined],
  ]);
});
