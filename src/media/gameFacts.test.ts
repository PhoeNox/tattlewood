// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "../table/game";
import { applyModeratorAction, type ModeratorAction } from "../table/moderatorAction";
import { viewFor } from "../table/playerView";
import { gameFacts } from "./gameFacts";

function gameAfter(...actions: ModeratorAction[]): Game {
  const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];
  const game: Game = { ...emptyGame, seats };
  return actions.reduce((current, action) => applyModeratorAction(current, action, () => 0), game);
}

const choose: ModeratorAction = { type: "chooseGame", ...islandPair() };
const show: ModeratorAction = { type: "showRoles" };
const nextPhase: ModeratorAction = { type: "nextPhase" };
const win: ModeratorAction = { type: "chooseWinner", team: "islanders" };

test.each([
  { when: "before a game is chosen", actions: [], camerasHidden: false },
  { when: "before the Roles are shown", actions: [choose], camerasHidden: false },
  { when: "by night", actions: [choose, show], camerasHidden: true },
  { when: "by day", actions: [choose, show, nextPhase], camerasHidden: false },
  { when: "by night with a winner", actions: [choose, show, win], camerasHidden: false },
])("$when the mesh is told the same of the game by the Moderator and a Player, but for the own Seat", ({ actions, camerasHidden }) => {
  const game = gameAfter(...actions);
  const view = viewFor(game, "s2", 0);

  expect(gameFacts(game)).toEqual({ camerasHidden, seatCount: 2, ownSeat: undefined });
  expect(gameFacts(view)).toEqual({ camerasHidden, seatCount: 2, ownSeat: "s2" });
});
