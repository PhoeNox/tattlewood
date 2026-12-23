// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { movePointer, type OwnHand } from "./nomination";
import { applyPlayerAction } from "./playerAction";
import { viewFor } from "./playerView";

/** The pointer reaches her first. */
const clara = "s3";
const kill = { type: "changeLife", seat: clara, life: "dead" } as const;
const takeLastVote = { type: "changeLastVote", seat: clara, spent: true } as const;

function actions(game: Game, ...steps: ModeratorAction[]): Game {
  return steps.reduce((current, step) => applyModeratorAction(current, step, Math.random), game);
}

function clarasHand(game: Game, raised: boolean): Game {
  return applyPlayerAction(game, clara, { type: "raiseHand", raised });
}

function isRaised(game: Game): boolean {
  return viewFor(game, clara).nomination?.hands.includes(clara) ?? false;
}

const { rulebook, roleSet } = islandPair();
const voting = { ...rulebook.voting, deadVotes: "onePerDeath" } as const;
const seats = ["Anna", "Ben", "Clara"].map((playerName, index) => ({
  id: `s${index + 1}`,
  playerName,
}));
const dayOne = actions(
  { ...emptyGame, seats },
  { type: "chooseGame", rulebook: { ...rulebook, voting }, roleSet },
  { type: "showRoles" },
  { type: "nextPhase" },
);
const entered = actions(dayOne, { type: "nominate", nominator: "s1", nominee: "s2" });
const alive = actions(entered, { type: "startVote", pace: 1000 });
const dead = actions(alive, kill);
const deadWithoutVote = actions(dead, takeLastVote);
const raised = clarasHand(alive, true);
const raisedWithoutVote = actions(clarasHand(dead, true), takeLastVote);

test.each<[string, Game, OwnHand | undefined]>([
  ["alive", alive, "canRaise"],
  ["dead with a last vote", dead, "canRaise"],
  ["dead without a last vote", deadWithoutVote, "cannotVote"],
  ["hand raised", raised, "canLower"],
  ["hand raised, then the last vote taken away", raisedWithoutVote, "canLower"],
  ["reached by the pointer", movePointer(alive), "standsLowered"],
  ["reached by the pointer, hand raised", movePointer(raised), "standsRaised"],
  ["reached, last vote taken from the raised hand", movePointer(raisedWithoutVote), "standsRaised"],
  ["reached by the pointer, dead without a last vote", movePointer(deadWithoutVote), "cannotVote"],
  ["no nomination", dayOne, undefined],
  ["vote not started", entered, "canRaise"],
  ["vote not started, hand raised", clarasHand(entered, true), "canLower"],
  ["vote not started, dead without a last vote", actions(entered, kill, takeLastVote), "cannotVote"],
  ["vote closed", actions(raised, { type: "closeVote" }), undefined],
])("%s: the view tells the Player what their hand can do, and only that is accepted", (_, game, ownHand) => {
  const before = isRaised(game);

  expect(viewFor(game, clara).ownHand).toBe(ownHand);
  expect(isRaised(clarasHand(game, true))).toBe(before || ownHand === "canRaise");
  expect(isRaised(clarasHand(game, false))).toBe(before && ownHand !== "canLower");
});
