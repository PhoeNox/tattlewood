// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import { withClickUnderWay } from "./clickUnderWay";
import { emptyGame, type Game } from "./game";
import type { ModeratorAction } from "./moderatorAction";
import { applying } from "./moderatorAction.fixtures";
import { ownVote } from "./ownVote";
import { applyPlayerAction } from "./playerAction";
import { viewFor } from "./playerView";
import { giveSeat } from "./seats";

const { rulebook, roleSet } = islandPair();
const allAtOnce = votingAllAtOnce(rulebook);
const seats = [
  { id: "s1", playerName: "Anna" },
  { id: "s2", playerName: "Ben" },
  { id: "s3", playerName: "Clara", life: "dead" as const, lastVoteTaken: true },
];
const beforeGame: Game = { ...emptyGame, seats };
const nominate: ModeratorAction = { type: "nominate", nominator: "s1", nominee: "s2" };
const startVote: ModeratorAction = { type: "startVote", pace: 1000, start: 0 };
const nextPhase: ModeratorAction = { type: "nextPhase" };
const running = applying(
  { ...beforeGame, ...islandPair(), phase: { kind: "night", number: 1 } }, [{ type: "showRoles" }],
);
const entered = applying(running, [nextPhase, nominate]);
const vote = { type: "raiseHand", raised: true, attempt: entered.voteAttempt } as const;

/** Each raises their hand, or lowers it when it is up; the Moderator is one of them. */
function clicking(game: Game, ...people: string[]): Game {
  return people.reduce((current, person) => {
    const raised = !current.raisedHands.includes(person);
    const action = { type: "moveHand", raised } as const;
    return person === "moderator"
      ? applying(current, [action])
      : applyPlayerAction(current, person, action, 0);
  }, game);
}

function handsSeen(game: Game) {
  return viewFor(game, "s2", 0).raisedHands;
}

test.each<[string, Game]>([
  ["by night", running],
  ["in a Nomination without a Vote", entered],
])("%s the living, the dead and the Moderator raise their hands, seen in the order in which they went up", (_, game) => {
  const raised = clicking(game, "s3", "moderator", "s1");
  const raisedAgain = clicking(raised, "s3", "s3");

  expect(handsSeen(raised)).toEqual(["s3", "moderator", "s1"]);
  expect(handsSeen(raisedAgain)).toEqual(["moderator", "s1", "s3"]);
});

test("a hand stays up through a change of Phase and an entered or cancelled Nomination", () => {
  const raised = clicking(running, "s1", "moderator");

  const later = applying(raised, [nextPhase, nominate, { type: "cancelNomination" }, nextPhase]);

  expect(handsSeen(later)).toEqual(["s1", "moderator"]);
});

test("a Vote takes all hands down, is none of them, and lets nobody ask to speak until it is over", () => {
  const raised = clicking(entered, "s1", "s3", "moderator");

  const started = applying(raised, [startVote]);
  const clicked = clicking(started, "s1", "moderator");
  const voted = applyPlayerAction(started, "s1", vote, 0);

  expect(clicked).toBe(started);
  expect(viewFor(started, "s2", 0)).toMatchObject({ raisedHands: [], nomination: { hands: [] } });
  const endings = (["closeVote", "abortVote", "cancelNomination"] as const)
    .map((type) => applying(voted, [{ type }]));
  expect(endings.map(handsSeen)).toEqual([[], [], []]);
  expect(endings.map((game) => handsSeen(clicking(game, "s1")))).toEqual([["s1"], ["s1"], ["s1"]]);
});

test("once there is a winner the hands ask to speak, although a Vote is still open, and go down when it goes on", () => {
  const raisingHand = { type: "moveHand", raised: true } as const;
  const choose = (team?: string) => ({ type: "chooseWinner", team }) as const;
  const open = applying({ ...entered, rulebook: allAtOnce }, [startVote]);
  const voted = applyPlayerAction(open, "s1", vote, 0);
  const won = applying(voted, [choose("islanders")]);
  const wonView = viewFor(won, "s2", 0);

  const raised = clicking(won, "s2", "moderator");
  const goingOn = applying(raised, [choose()]);

  expect(handsSeen(raised)).toEqual(["s2", "moderator"]);
  expect(withClickUnderWay(wonView, raisingHand).raisedHands).toEqual(["s2"]);
  expect(ownVote(wonView, 0)).toBeUndefined();
  expect(applyPlayerAction(won, "s2", vote, 0)).toBe(won);
  expect(goingOn).toEqual({ ...voted, winner: undefined });
  expect(clicking(goingOn, "s2")).toBe(goingOn);
});

test("a hand goes down with its Occupant or its Seat, and all with a new game", () => {
  const raised = clicking(running, "s1", "moderator", "s3");

  const handedOver = giveSeat(raised, "s1", "Finn");
  const deleted = applying(raised, [{ type: "deleteSeat", seat: "s3" }]);
  const anew = [{ type: "newGame" } as const, { type: "chooseGame", rulebook, roleSet } as const]
    .map((action) => applying(raised, [action]));

  expect(handsSeen(handedOver)).toEqual(["moderator", "s3"]);
  expect(handsSeen(deleted)).toEqual(["s1", "moderator"]);
  expect(anew.map(handsSeen)).toEqual([[], []]);
});

test("the table learns nothing of a vote that the Moderator enters before the start", () => {
  const given = applying(
    entered, [{ type: "changeVote", nomination: 0, seat: "s3", raised: true, weight: 2 }],
  );

  const [before, after] = [entered, given].map((game) => viewFor(game, "s1", 0));
  expect(after).toEqual(before);
});

test("a hand that an earlier version stored for a Nomination does not become a vote", () => {
  const [nomination] = entered.nominations;
  const votes = [{ seat: "s1", raised: true, weight: 1 }];
  const stored = { ...entered, nominations: [{ ...nomination, votes }] };

  const started = applying(stored, [startVote]);

  expect(viewFor(started, "s1", 0).nomination?.hands).toEqual([]);
});
