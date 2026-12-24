// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { emptyGame } from "../table/game";
import { chatTable } from "./chatRules";
import { chatsAfter, MOST_MESSAGES, noChats, type ChatMessage, type Chats } from "./chats";

function message(id: string, text = id): ChatMessage {
  return { id, from: "s1", to: "table", senderName: "Anna", text };
}

function chatsWith(messages: readonly ChatMessage[]): Chats {
  return { gameNumber: 1, messages };
}

test("a new game empties the Chats, and the same one keeps them", () => {
  const before = chatsWith([message("a")]);
  const table = chatTable(emptyGame);
  const newTable = { ...table, gameNumber: 2 };

  expect(chatsAfter(before, { type: "table", table })).toBe(before);
  expect(chatsAfter(before, { type: "table", table: newTable })).toEqual({
    gameNumber: 2, messages: [],
  });
});

test("a message with a known id changes nothing, whoever sends it", () => {
  const before = chatsWith([message("a", "Watches the harbour")]);

  const own = chatsAfter(before, { type: "message", message: message("a", "Sleeps") });
  const others = chatsAfter(before, {
    type: "message", message: { ...message("a", "Sleeps"), from: "s2" },
  });

  expect(own).toBe(before);
  expect(others).toBe(before);
});

test("beyond 3,000 messages the oldest are dropped first", () => {
  expect(MOST_MESSAGES).toBe(3_000);
  const ids = Array.from({ length: MOST_MESSAGES }, (_, index) => `message ${index}`);
  const full = chatsWith(ids.map((id) => message(id)));

  const { messages } = chatsAfter(full, { type: "message", message: message("last") });

  expect(messages.map(({ id }) => id)).toEqual([...ids.slice(1), "last"]);
});

test("what the Moderator's browser keeps takes the place of what the page had", () => {
  const kept = [message("a"), message("b")];

  const before = chatsAfter(noChats, { type: "message", message: message("old") });

  expect(chatsAfter(before, { type: "told", messages: kept }).messages).toEqual(kept);
});
