// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { stageOf } from "./stage";

function after(...actions: ModeratorAction[]): Game {
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random), emptyGame,
  );
}

const pair = islandPair();
const choose: ModeratorAction = { type: "chooseGame", ...pair };
const show: ModeratorAction = { type: "showRoles" };
const nextPhase: ModeratorAction = { type: "nextPhase" };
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
