// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { defaultChatSettings, type ChatSettings } from "../content/chatSettings";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import { applyModeratorAction } from "./moderatorAction";

test("the game keeps its own copy of the chosen files", () => {
  const pair = islandPair();
  const game = applyModeratorAction(emptyGame, { type: "chooseGame", ...pair }, Math.random);

  pair.rulebook.teams.pop();
  pair.roleSet.roles.pop();

  expect(game.rulebook).toEqual(islandPair().rulebook);
  expect(game.roleSet).toEqual(islandPair().roleSet);
});

test("choosing another game starts a new one with the Seats, their names and its Chats", () => {
  const seat = {
    id: "s1",
    playerName: "Anna",
    trueRole: "tide-reader",
    team: "islanders",
    believedRole: "tide-reader",
    believedTeam: "islanders",
    life: "dead" as const,
    lastVoteTaken: true,
    markers: [{ id: 1, text: "Asked twice" }],
    snapshot: { madeAt: 0, seats: [] },
    fieldAddedLater: "gone",
  };
  const game: Game = {
    ...emptyGame,
    ...islandPair(),
    gameNumber: 4,
    voteAttempt: 7,
    seats: [seat],
    wishesToSpeak: ["s1"],
    rolesShown: true,
    everythingRevealed: true,
    winner: "islanders",
    phase: { kind: "day", number: 3 },
    nightProgress: [0],
    history: [{ event: { type: "died", playerName: "Anna" }, closedVotes: 0 }],
    chatSettings: { ...defaultChatSettings, public: "always" },
  };
  const { rulebook, roleSet } = islandPair();
  const chats: ChatSettings = {
    public: "none",
    moderator: "none",
    players: { between: "neighbours", open: "always", readBy: "theTwo", noticedBy: "everyone" },
  };
  const other = { rulebook: { ...rulebook, id: "other-rules", chats }, roleSet };

  const chosen = applyModeratorAction(game, { type: "chooseGame", ...other }, Math.random);

  expect(chosen).toEqual({
    ...other,
    gameNumber: 5,
    seatingNumber: 0,
    voteAttempt: 7,
    seats: [{ id: "s1", playerName: "Anna" }],
    wishesToSpeak: [],
    rolesShown: false,
    everythingRevealed: false,
    phase: { kind: "night", number: 1 },
    nightProgress: [],
    nominations: [],
    history: [],
    chatSettings: chats,
  });
});
