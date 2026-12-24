// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { emptyGame } from "../table/game";
import { chatTable } from "./chatRules";
import { noChats, type ChatMessage, type MessageId } from "./chats";
import { chatsViewOf } from "./chatsView";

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
