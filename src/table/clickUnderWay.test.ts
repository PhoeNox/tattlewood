// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { isVoteRefused, withClickUnderWay } from "./clickUnderWay";
import { emptyGame, type Game } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import type { CastVote } from "./nomination";
import { applyPlayerAction } from "./playerAction";
import { viewFor } from "./playerView";
import { viewAt } from "./viewAt";

/** In the Vote on the first Nomination. */
const raising: CastVote = { type: "raiseHand", raised: true, attempt: 1 };
const lowering: CastVote = { ...raising, raised: false };

function after(game: Game, ...actions: ModeratorAction[]): Game {
  return actions.reduce((next, action) => applyModeratorAction(next, action, Math.random), game);
}

/** Ben is nominated, so that a Pointer reaches Anna first. */
function nominatedGame(): Game {
  const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];
  return after(
    { ...emptyGame, seats },
    { type: "chooseGame", ...islandPair() },
    { type: "showRoles" },
    { type: "nextPhase" },
    { type: "nominate", nominator: "s1", nominee: "s2" },
  );
}

const startVote: ModeratorAction = { type: "startVote", pace: 1000, start: 0 };

/** The Pointer reaches Anna after 4 seconds. */
function votingGame(): Game {
  return after(nominatedGame(), startVote);
}

test("a click under way shows what the Moderator's answer will show, except the count", () => {
  const lowered = votingGame();
  const raised = applyPlayerAction(lowered, "s1", raising, 0);

  const loweredView = viewFor(lowered, "s1", 0);
  const raisedView = viewFor(raised, "s1", 0);

  expect(withClickUnderWay(loweredView, raising)).toEqual(raisedView);
  expect(withClickUnderWay(raisedView, lowering)).toEqual(loweredView);
});

test("a Hand under way is last in the order, and once a Vote runs neither shown nor refused", () => {
  const raisingHand = { type: "moveHand", raised: true } as const;
  const asked = after(nominatedGame(), raisingHand);
  const view = viewFor(asked, "s1", 0);
  const voting = after(asked, startVote);
  const votingView = viewFor(voting, "s1", 0);

  const shown = withClickUnderWay(view, raisingHand);

  expect(shown.raisedHands).toEqual(["moderator", "s1"]);
  expect(withClickUnderWay(shown, { ...raisingHand, raised: false })).toEqual(view);
  expect(withClickUnderWay(votingView, raisingHand)).toEqual(votingView);
  expect(isVoteRefused(votingView, raisingHand)).toBe(false);
});

test("a click under way when the Pointer locks the Seat still shows, locked", () => {
  const view = viewFor(votingGame(), "s1", 4000);

  const shown = withClickUnderWay(view, raising);

  const seen = viewAt(shown, 4000);
  expect(seen).toMatchObject({ ownVote: "standsRaised", nomination: { hands: ["s1"], votes: 0 } });
  expect(withClickUnderWay(shown, lowering)).toEqual(view);
});

test("whoever lost the vote after raising the hand can lower it, but not raise it again", () => {
  const raised = applyPlayerAction(votingGame(), "s1", raising, 0);
  const spent = after(
    raised,
    { type: "changeLife", seat: "s1", life: "dead" },
    { type: "changeLastVote", seat: "s1", spent: true },
  );
  const view = viewFor(spent, "s1", 0);
  expect(viewAt(view, 0).ownVote).toBe("canLower");

  const lowered = withClickUnderWay(view, lowering);

  const seen = viewAt(lowered, 0);
  expect(seen).toMatchObject({ ownVote: "cannotVote", nomination: { hands: [] } });
  expect(withClickUnderWay(lowered, raising)).toEqual(lowered);
});

test("a click changes nothing in a closed vote, where it is refused, and nothing without a Nomination", () => {
  const closed = after(votingGame(), { type: "closeVote" });
  const cancelled = after(nominatedGame(), { type: "cancelNomination" });
  const closedView = viewFor(closed, "s1", 0);
  const cancelledView = viewFor(cancelled, "s1", 0);

  expect(withClickUnderWay(closedView, raising)).toEqual(closedView);
  expect(isVoteRefused(closedView, raising)).toBe(true);
  expect(isVoteRefused(closedView, lowering)).toBe(false);
  expect(withClickUnderWay(cancelledView, raising)).toEqual(cancelledView);
  expect(isVoteRefused(cancelledView, raising)).toBe(false);
});

test("a click meant for an earlier Nomination neither shows in a new one nor counts as refused", () => {
  const renominated = after(
    nominatedGame(), { type: "nominate", nominator: "s2", nominee: "s1" }, startVote,
  );
  const view = viewFor(renominated, "s1", 0);

  expect(withClickUnderWay(view, raising)).toEqual(view);
  expect(isVoteRefused(view, raising)).toBe(false);
});
