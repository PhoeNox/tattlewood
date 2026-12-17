// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import { historyOf } from "./history";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";

const seats = ["Anna", "Ben", "Clara", "Dora"].map((playerName, index) => ({
  id: `s${index + 1}`,
  playerName,
}));

function played(actions: ModeratorAction[], from: Game = { ...emptyGame, seats }): Game {
  return actions.reduce((game, action) => applyModeratorAction(game, action, Math.random), from);
}

const firstNightAndDay: ModeratorAction[] = [
  { type: "chooseGame", ...islandPair() },
  { type: "showRoles" },
  { type: "changeLife", seat: "s4", life: "pendingDeath" },
  { type: "sendSnapshot", seat: "s1", madeAt: 0 },
  { type: "nextPhase" },
  { type: "changeLife", seat: "s4", life: "dead" },
  { type: "nominate", nominator: "s1", nominee: "s2" },
  { type: "startVote", pace: 1000 },
  { type: "changeVote", nomination: 0, seat: "s3", raised: true },
  { type: "closeVote" },
  { type: "changeLife", seat: "s2", life: "dead" },
  { type: "nominate", nominator: "s3", nominee: "s1" },
  { type: "startVote", pace: 1000 },
  { type: "changeVote", nomination: 1, seat: "s1", raised: true, weight: 2 },
  { type: "closeVote" },
  { type: "nextPhase" },
  { type: "changeLife", seat: "s2", life: "alive" },
];

test("the History lists what happened, newest first and grouped by day and night", () => {
  const game = played(firstNightAndDay);

  expect(historyOf(game)).toEqual([
    {
      phase: { kind: "night", number: 2 },
      events: [{ type: "returned", playerName: "Ben" }],
    },
    {
      phase: { kind: "day", number: 1 },
      events: [
        {
          type: "nominated",
          nominator: "s3",
          nominee: "s1",
          votes: [{ seat: "s1", raised: true, weight: 2 }],
          total: 2,
        },
        { type: "died", playerName: "Ben" },
        {
          type: "nominated",
          nominator: "s1",
          nominee: "s2",
          votes: [{ seat: "s3", raised: true, weight: 1 }],
          total: 1,
        },
        { type: "died", playerName: "Dora" },
      ],
    },
    {
      phase: { kind: "night", number: 1 },
      events: [{ type: "snapshotSent", playerName: "Anna" }],
    },
  ]);
});

test("a corrected vote appears corrected, while a renamed Seat leaves earlier entries as they were", () => {
  const game = played(
    [
      { type: "changeVote", nomination: 0, seat: "s3", raised: false },
      { type: "changeVote", nomination: 0, seat: "s4", raised: true },
    ],
    played(firstNightAndDay),
  );
  const renamed = { ...game, seats: game.seats.map((seat) => ({ ...seat, playerName: "Eva" })) };

  const [, day] = historyOf(renamed);

  expect(day.events.at(-1)).toEqual({ type: "died", playerName: "Dora" });
  expect(day.events.at(-2)).toMatchObject({ votes: [{ seat: "s4", raised: true }], total: 1 });
});

test("a nomination whose vote was never closed is not listed", () => {
  const game = played(
    [
      { type: "nextPhase" },
      { type: "nominate", nominator: "s1", nominee: "s2" },
      { type: "startVote", pace: 1000 },
      { type: "changeVote", nomination: 0, seat: "s3", raised: true },
      { type: "cancelNomination" },
      { type: "nominate", nominator: "s3", nominee: "s4" },
      { type: "startVote", pace: 1000 },
    ],
    played(firstNightAndDay.slice(0, 2)),
  );

  expect(historyOf(game)).toEqual([
    { phase: { kind: "day", number: 1 }, events: [] },
    { phase: { kind: "night", number: 1 }, events: [] },
  ]);
});

test("choosing a game and starting a new one clear the History", () => {
  const game = played(firstNightAndDay);

  const chosenAgain = played([{ type: "chooseGame", ...islandPair() }], game);
  const next = played([{ type: "newGame" }], game);

  expect(historyOf(chosenAgain)).toEqual([{ phase: { kind: "night", number: 1 }, events: [] }]);
  expect(historyOf(next)).toEqual([]);
});
