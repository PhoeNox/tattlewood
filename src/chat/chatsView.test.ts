// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { defaultChatSettings, type ChatSettings } from "../content/chatSettings";
import { emptyGame, type Game } from "../table/game";
import { chatTable } from "./chatRules";
import { noChats, type ChatMessage, type MessageId } from "./chats";
import { chatsViewOf, isListed } from "./chatsView";

const messages: readonly ChatMessage[] = ["s1", "s2", "s1", "s2", "s3"].map(
  (from, index) => ({ id: `message ${index + 1}`, from, to: "table", text: "Hello" }),
);

function unreadWith(lastRead: MessageId | undefined) {
  const chats = { ...noChats, messages, lastRead: { table: lastRead } };
  const table = chatTable(emptyGame);
  const [chat] = chatsViewOf(chats, table, "s1", { moderator: true }).own;
  return chat.unread;
}

test.each([
  ["nothing was read", undefined, 3],
  ["something was read", "message 2", 2],
  ["all was read", "message 5", 0],
  ["what was read is no longer kept", "message 0", 3],
])("when %s, the unread messages of others count", (_, lastRead, unread) => {
  expect(unreadWith(lastRead)).toBe(unread);
});

/** The list of the Player at the first Seat, as "partner: lock". */
function listIn(chatSettings: ChatSettings, game: Partial<Game> = {}, written = messages) {
  const chats = { ...noChats, messages: written };
  const table = chatTable({ ...emptyGame, chatSettings, ...game });
  const { own } = chatsViewOf(chats, table, "s1", { moderator: true });
  return own.filter(isListed).map(({ partner, lock }) => `${partner}: ${lock ?? "open"}`);
}

test("a Chat that is turned off is in the list only if it holds messages", () => {
  const off: ChatSettings = { ...defaultChatSettings, public: "none", moderator: "none" };

  expect(listIn(off)).toEqual(["table: off"]);
  expect(listIn(off, {}, [])).toEqual([]);
});

test("a Chat that is only closed for the night stays in the list, even if empty", () => {
  const night = { rolesShown: true, phase: { kind: "night", number: 1 } } as const;

  expect(listIn(defaultChatSettings, night, [])).toEqual(["table: night", "moderator: open"]);
});
