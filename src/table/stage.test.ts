// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, emptySeat, type Game } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { viewFor } from "./playerView";
import { isNightAtTable, mayRecall, stageOf } from "./stage";

function after(...actions: ModeratorAction[]): Game {
  const seated: Game = { ...emptyGame, seats: [emptySeat("s1", "Anna")] };
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random), seated,
  );
}

const pair = islandPair();
const choose: ModeratorAction = { type: "chooseGame", ...pair };
const show: ModeratorAction = { type: "showRoles" };
const nextPhase: ModeratorAction = { type: "nextPhase" };
const win: ModeratorAction = { type: "chooseWinner", team: "islanders" };
const firstNight = { kind: "night", number: 1 };
const firstDay = { kind: "day", number: 1 };

test.each([
  { when: "the Room is new", actions: [], stage: { kind: "noGame" } },
  { when: "a game is chosen", actions: [choose], stage: { kind: "preparing", ...pair } },
  {
    when: "the Roles are shown",
    actions: [choose, show],
    stage: { kind: "running", ...pair, phase: firstNight },
  },
  {
    when: "the Moderator switches the Phase",
    actions: [choose, show, nextPhase],
    stage: { kind: "running", ...pair, phase: firstDay },
  },
  {
    when: "the Roles are dealt again",
    actions: [choose, show, { type: "dealRoles", roles: [] }],
    stage: { kind: "preparing", ...pair },
  },
  {
    when: "a new game begins",
    actions: [choose, show, { type: "newGame" }],
    stage: { kind: "noGame" },
  },
] satisfies { when: string; actions: ModeratorAction[]; stage: unknown }[])("the stage is $stage.kind once $when", ({ actions, stage }) => {
  expect(stageOf(after(...actions))).toEqual(stage);
});

test.each([
  { when: "in a new Room", actions: [], isNight: false },
  { when: "before the Roles are shown", actions: [choose], isNight: false },
  { when: "by night", actions: [choose, show], isNight: true },
  { when: "by day", actions: [choose, show, nextPhase], isNight: false },
  { when: "by night with a winner", actions: [choose, show, win], isNight: false },
  {
    when: "once the Roles are dealt again by night",
    actions: [choose, show, { type: "dealRoles", roles: [] }],
    isNight: false,
  },
] satisfies { when: string; actions: ModeratorAction[]; isNight: boolean }[])("$when it counts as night at the table: $isNight, for the Moderator and for a Player", ({ actions, isNight }) => {
  const game = after(...actions);
  const view = viewFor(game, "s1", 0);

  expect(isNightAtTable(game)).toBe(isNight);
  expect(isNightAtTable(view)).toBe(isNight);
});

test("the Moderator may recall everyone by day alone, also with a winner", () => {
  const games = [after(choose), after(choose, show), after(choose, show, nextPhase, win)];

  expect(games.map(mayRecall)).toEqual([false, false, true]);
});
