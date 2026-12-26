// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { viewFor } from "./playerView";

function shownGame(): Game {
  const seats = [
    {
      id: "s1",
      playerName: "Anna",
      trueRole: "muddled-cooper",
      team: "islanders",
      believedRole: "tide-reader",
      believedTeam: "islanders",
    },
    {
      id: "s2",
      playerName: "Ben",
      trueRole: "false-pilot",
      team: "wreckers",
      believedRole: "false-pilot",
      believedTeam: "wreckers",
    },
    { id: "s3", playerName: "Clara" },
  ];
  return { ...emptyGame, ...islandPair(), seats, rolesShown: true };
}

function act(game: Game, ...actions: ModeratorAction[]): Game {
  return actions.reduce(
    (current, action) => applyModeratorAction(current, action, Math.random), game,
  );
}

test("the Roles of the others stay hidden until the Moderator shows all of them", () => {
  const ended = act(shownGame(), { type: "chooseWinner", team: "islanders" });
  expect(viewFor(ended, "s2", 0).revealedRoles).toBeUndefined();

  const revealed = act(ended, { type: "revealEverything" });

  expect(viewFor(revealed, "s2", 0).revealedRoles).toEqual([
    { seat: "s1", trueRole: "muddled-cooper", believedRole: "tide-reader", team: "islanders" },
    { seat: "s2", trueRole: "false-pilot", team: "wreckers" },
    { seat: "s3" },
  ]);
});

test.each<ModeratorAction>([
  { type: "dealRoles", roles: ["tide-reader", "false-pilot"] },
  { type: "chooseGame", ...islandPair() },
])("after showing all Roles, $type hides them again", (action) => {
  const revealed = act(shownGame(), { type: "revealEverything" });

  const changed = act(revealed, action);

  expect(viewFor(changed, "s2", 0).revealedRoles).toBeUndefined();
});

test("a new game keeps only the Seats, their names and hand-overs, and needs a game chosen again", () => {
  const seats = shownGame().seats.map((seat) => ({
    ...seat, life: "dead" as const, fieldOfLaterTickets: "gone",
  }));
  const givenAway = seats.with(1, { ...seats[1], handOvers: 2 });
  const withLaterFields = { ...shownGame(), seats: givenAway, fieldOfLaterTickets: "gone" };
  const ended: Game = withLaterFields;
  const revealed = act(
    ended,
    { type: "chooseWinner", team: "islanders" },
    { type: "revealEverything" },
  );

  const next = act(revealed, { type: "newGame" });

  expect(next).toEqual({
    ...emptyGame,
    gameNumber: emptyGame.gameNumber + 1,
    seats: [
      { id: "s1", playerName: "Anna" },
      { id: "s2", playerName: "Ben", handOvers: 2 },
      { id: "s3", playerName: "Clara" },
    ],
  });
});
