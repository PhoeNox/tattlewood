// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { defaultChatSettings, type ChatSettings } from "../content/chatSettings";
import { emptyGame, type Game } from "../table/game";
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
