// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import {
  defaultChatSettings, type ChatSettings, type PlayerChatSettings,
} from "../content/chatSettings";
import { emptyGame, emptySeat, type Game } from "../table/game";
import { theModerator } from "../table/person";
import { chatTable, lockByRules } from "./chatRules";

const day = { kind: "day", number: 1 } as const;
const night = { kind: "night", number: 1 } as const;

function lockIn(game: Partial<Game>, openPublic: ChatSettings["public"]) {
  const chatSettings = { ...defaultChatSettings, public: openPublic };
  const table = chatTable({ ...emptyGame, rolesShown: true, chatSettings, ...game });
  return lockByRules(table, "s1", "table");
}

test.each([
  { openPublic: "byDay", at: "by day", game: { phase: day }, lock: undefined },
  { openPublic: "byDay", at: "by night", game: { phase: night }, lock: "night" },
  {
    openPublic: "byDay", at: "by night before the game runs",
    game: { phase: night, rolesShown: false }, lock: undefined,
  },
  {
    openPublic: "byDay", at: "by night with a winner",
    game: { phase: night, winner: "islanders" }, lock: undefined,
  },
  { openPublic: "always", at: "by night", game: { phase: night }, lock: undefined },
  { openPublic: "none", at: "by day", game: { phase: day }, lock: "off" },
] as const)("the Public Chat set to $openPublic has $at the lock $lock", ({ openPublic, game, lock }) => {
  expect(lockIn(game, openPublic)).toBe(lock);
});

test.each([
  { moderatorChats: "always", at: "by day", phase: day, lock: undefined },
  { moderatorChats: "always", at: "by night", phase: night, lock: undefined },
  { moderatorChats: "none", at: "by day", phase: day, lock: "off" },
] as const)(
  "the Moderator Chats set to $moderatorChats have $at the lock $lock, whoever writes",
  ({ moderatorChats, phase, lock }) => {
    const chatSettings = { ...defaultChatSettings, moderator: moderatorChats };
    const table = chatTable({ ...emptyGame, rolesShown: true, chatSettings, phase });

    expect(lockByRules(table, "s1", theModerator)).toBe(lock);
    expect(lockByRules(table, theModerator, "s1")).toBe(lock);
  },
);

function playersLock(
  players: Partial<PlayerChatSettings>, seatCount: number, [from, to]: readonly [string, string],
  game: Partial<Game> = {},
) {
  const chatSettings = {
    ...defaultChatSettings, players: { ...defaultChatSettings.players, ...players },
  };
  const seats = Array.from({ length: seatCount }, (_, index) => emptySeat(`s${index + 1}`, "Anna"));
  const table = chatTable({
    ...emptyGame, rolesShown: true, phase: day, chatSettings, seats, ...game,
  });
  return lockByRules(table, from, to);
}

test.each([
  { seatCount: 5, pair: ["s2", "s3"], lock: undefined },
  { seatCount: 5, pair: ["s3", "s2"], lock: undefined },
  { seatCount: 5, pair: ["s1", "s5"], lock: undefined },
  { seatCount: 5, pair: ["s5", "s1"], lock: undefined },
  { seatCount: 5, pair: ["s1", "s3"], lock: "notNeighbours" },
  { seatCount: 5, pair: ["s4", "s1"], lock: "notNeighbours" },
  { seatCount: 3, pair: ["s1", "s3"], lock: undefined },
  { seatCount: 2, pair: ["s1", "s2"], lock: undefined },
  { seatCount: 2, pair: ["s2", "s1"], lock: undefined },
] as const)("among $seatCount Seats with Neighbours only, $pair have the lock $lock", ({ seatCount, pair, lock }) => {
  expect(playersLock({ between: "neighbours" }, seatCount, pair)).toBe(lock);
});

test("a dead Neighbour is one as well, and nobody is skipped to a living one", () => {
  const seats = ["s1", "s2", "s3", "s4"].map((id) => emptySeat(id, "Anna"));
  const dead = seats.with(1, { ...seats[1], life: "dead" });

  expect(playersLock({ between: "neighbours" }, 4, ["s1", "s2"], { seats: dead })).toBeUndefined();
  expect(playersLock({ between: "neighbours" }, 4, ["s1", "s3"], { seats: dead }))
    .toBe("notNeighbours");
});

test.each([
  { players: { between: "nobody" }, at: "by day", phase: day, lock: "off" },
  { players: { between: "everyone" }, at: "by day", phase: day, lock: undefined },
  { players: { between: "everyone", open: "byDay" }, at: "by night", phase: night, lock: "night" },
  {
    players: { between: "everyone", open: "always" }, at: "by night", phase: night,
    lock: undefined,
  },
  // the reason that stays by day too
  {
    players: { between: "neighbours", open: "byDay" }, at: "by night", phase: night,
    lock: "notNeighbours",
  },
] as const)("Player Chats set to $players have $at the lock $lock", ({ players, phase, lock }) => {
  expect(playersLock(players, 5, ["s1", "s3"], { phase })).toBe(lock);
});

test("nobody writes to a Seat that is gone, or from one", () => {
  expect(playersLock({}, 2, ["s1", "s9"])).toBe("off");
  expect(playersLock({}, 2, ["s9", "s1"])).toBe("off");
});
