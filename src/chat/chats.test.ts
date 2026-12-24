// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { emptyGame } from "../table/game";
import { theModerator } from "../table/person";
import { chatTable } from "./chatRules";
import { chatsAfter, MOST_MESSAGES, noChats, type ChatMessage, type Chats } from "./chats";

function message(id: string, text = id): ChatMessage {
  return { id, from: "s1", to: "table", senderName: "Anna", text };
}

function chatsWith(messages: readonly ChatMessage[]): Chats {
  return { ...noChats, gameNumber: 1, messages };
}

function idsOf({ messages }: Chats) {
  return messages.map(({ id }) => id);
}

test("a new game empties the Chats, and the same one keeps them", () => {
  const before: Chats = { ...chatsWith([message("a")]), lastRead: { table: "a" } };
  const table = chatTable(emptyGame);
  const newTable = { ...table, gameNumber: 2 };

  expect(chatsAfter(before, { type: "table", table })).toBe(before);
  expect(chatsAfter(before, { type: "table", table: newTable })).toEqual({
    ...noChats, gameNumber: 2,
  });
});

test("what was private to a Seat that was handed over or deleted goes, the Public Chat stays", () => {
  const toModerator = (id: string, from: string): ChatMessage =>
    ({ id, from, to: theModerator, text: id });
  const fromModerator: ChatMessage = { id: "c", from: theModerator, to: "s2", text: "c" };
  const between = (id: string, to: string): ChatMessage => ({ id, from: "s3", to, text: id });
  const messages = [
    toModerator("a", "s1"), toModerator("b", "s3"), fromModerator, message("public"),
    between("d", "s1"), between("e", "s2"), between("f", "s4"),
  ];
  const before: Chats = {
    ...chatsWith(messages),
    handOvers: { s1: 0, s2: 1, s3: 0, s4: 2 },
    lastRead: { s1: "a", s3: "b", table: "public" },
  };
  const seatsNow = [["s1", 1], ["s3", 0], ["s4", 2]] as const;
  const seats = seatsNow.map(([id, handOvers]) =>
    ({ id, handOvers, playerName: id, alive: true, canVote: true }));
  const table = { ...chatTable(emptyGame), seats };

  const after = chatsAfter(before, { type: "table", table });

  expect(idsOf(after)).toEqual(["b", "public", "f"]);
  expect(after.lastRead).toEqual({ s3: "b", table: "public" });
  expect(chatsAfter(after, { type: "table", table })).toBe(after);
});

test("a known id of the same sender takes the place of the message, one of another changes nothing", () => {
  const before = chatsWith([message("a", "Watches the harbour"), message("b")]);
  const again: ChatMessage = { ...message("a", "Watches the harbour"), delivery: "underWay" };
  const foreign = { ...message("a", "Sleeps"), from: "s2" };

  const own = chatsAfter(before, { type: "message", message: again });
  const others = chatsAfter(before, { type: "message", message: foreign });

  expect(own.messages).toEqual([again, message("b")]);
  expect(others).toBe(before);
});

test("messages with the same id stand side by side in two Chats, and the text of one that has arrived stays", () => {
  const between: ChatMessage = { ...message("a", "Meet me"), to: "s2" };
  const before = chatsWith([between]);

  const both = chatsAfter(before, { type: "message", message: message("a", "Hello") });
  const otherText = chatsAfter(both, { type: "message", message: message("a", "Bye") });

  expect(both.messages).toEqual([between, message("a", "Hello")]);
  expect(otherText).toBe(both);
});

test("the Chats follow each table, also one with lower numbers than before", () => {
  const between: ChatMessage = { ...message("a"), to: "s2" };
  const before: Chats = {
    ...chatsWith([between, message("b")]), seatingNumber: 3, handOvers: { s1: 0, s2: 0 },
  };
  const table = { ...chatTable(emptyGame), gameNumber: 1, seatingNumber: 2 };

  const after = chatsAfter(before, { type: "table", table });
  const nextGame = chatsAfter(before, { type: "table", table: { ...table, gameNumber: 2 } });

  expect(after).toEqual({ ...noChats, gameNumber: 1, seatingNumber: 2, messages: [message("b")] });
  expect(nextGame).toEqual({ ...noChats, gameNumber: 2, seatingNumber: 2 });
});

test("a message under way that arrives goes where the Moderator's browser put it, to the end", () => {
  const before = chatsWith([{ ...message("a"), delivery: "underWay" }, message("b")]);

  const after = chatsAfter(before, { type: "message", message: message("a") });

  expect(after.messages).toEqual([message("b"), message("a")]);
});

test("only a message still under way can fail", () => {
  const before = chatsWith([message("a"), { ...message("b"), delivery: "underWay" }]);

  const after = chatsAfter(before, { type: "failed", ids: ["a", "b"] });

  expect(after.messages).toEqual([message("a"), { ...message("b"), delivery: "failed" }]);
  expect(chatsAfter(after, { type: "failed", ids: ["a", "b"] })).toBe(after);
});

test("what counts as read reaches up to the newest message that has arrived", () => {
  const before = chatsWith([message("a"), message("b"), { ...message("c"), delivery: "failed" }]);

  const after = chatsAfter(before, { type: "read", self: "s2", partner: "table" });

  expect(after.lastRead).toEqual({ table: "b" });
  expect(chatsAfter(after, { type: "read", self: "s2", partner: "table" })).toBe(after);
  const emptied = { ...after, messages: [] };
  expect(chatsAfter(emptied, { type: "read", self: "s2", partner: "table" })).toBe(emptied);
});

test("beyond 3,000 messages the oldest are dropped first", () => {
  expect(MOST_MESSAGES).toBe(3_000);
  const ids = Array.from({ length: MOST_MESSAGES }, (_, index) => `message ${index}`);
  const full = chatsWith(ids.map((id) => message(id)));

  const { messages } = chatsAfter(full, { type: "message", message: message("last") });

  expect(messages.map(({ id }) => id)).toEqual([...ids.slice(1), "last"]);
});

test("at a Player's page the Player Chats and what the Moderator's browser keeps have a limit each", () => {
  const between = Array.from({ length: MOST_MESSAGES }, (_, index): ChatMessage =>
    ({ ...message(`between ${index}`), to: "s2" }));
  const told = publicMessages(MOST_MESSAGES);

  const full = chatsAfter(chatsWith(between), { type: "told", messages: told });
  const oneMore = chatsAfter(full, { type: "message", message: message("public") });
  const after = chatsAfter(oneMore, { type: "message", message: { ...message("last"), to: "s2" } });

  expect(full.messages).toEqual([...told, ...between]);
  expect(after.messages.length).toBe(2 * MOST_MESSAGES);
  expect(after.messages.slice(0, -2)).toEqual([...told.slice(1), ...between.slice(1)]);
  expect(idsOf(after).slice(-2)).toEqual(["public", "last"]);
});

test("what the Moderator's browser keeps takes the place of what the page had", () => {
  const kept = [message("a"), message("b")];

  const before = chatsAfter(noChats, { type: "message", message: message("old") });

  expect(chatsAfter(before, { type: "told", messages: kept }).messages).toEqual(kept);
});

test("what the Moderator's browser keeps spares the own messages that have not reached it", () => {
  const arrived: ChatMessage = { ...message("a"), delivery: "failed" };
  const failed: ChatMessage = { ...message("b"), delivery: "failed" };
  const before = chatsWith([arrived, failed, message("c")]);

  const after = chatsAfter(before, { type: "told", messages: [message("a"), message("d")] });

  expect(idsOf(after)).toEqual(["a", "d", "b"]);
  expect(after.messages[0]).toEqual(message("a"));
});

test("what the Moderator's browser keeps spares the Player Chats, of which it knows nothing", () => {
  const between: ChatMessage = { id: "b", from: "s2", to: "s1", text: "Meet me" };
  const before = chatsWith([message("a"), between]);

  const after = chatsAfter(before, { type: "told", messages: [message("c")] });

  expect(after.messages).toEqual([message("c"), between]);
});

test("a delivered message goes to the end with the Phase in which it arrived, and only once", () => {
  const between: ChatMessage = { id: "a", from: "s1", to: "s2", text: "Meet me" };
  const phase = { kind: "day", number: 2 } as const;
  const before = chatsWith([{ ...between, delivery: "failed" }, message("b")]);

  const confirmation = { type: "delivered", phase, confirmedAt: 7 } as const;

  const after = chatsAfter(before, { ...confirmation, id: "a" });

  expect(after.messages).toEqual([message("b"), { ...between, phase }]);
  expect(chatsAfter(after, { ...confirmation, id: "a" })).toBe(after);
});

test("a copy is kept once for its sender and receiver, whoever has used its id before", () => {
  const copy: ChatMessage = { id: "a", from: "s1", to: "s2", text: "I watch the harbour" };
  const reply: ChatMessage = { id: "a", from: "s2", to: "s1", text: "Said first" };
  const before = chatsWith([reply]);

  const after = chatsAfter(before, { type: "copies", messages: [copy] });

  expect(after.messages).toEqual([reply, { ...copy, isCopy: true }]);
  expect(chatsAfter(after, { type: "copies", messages: [copy] })).toBe(after);
});

test("a copy that stands twice in one batch is kept once", () => {
  const copy: ChatMessage = { id: "a", from: "s1", to: "s2", text: "I watch the harbour" };

  const after = chatsAfter(chatsWith([]), { type: "copies", messages: [copy, copy] });

  expect(after.messages).toEqual([{ ...copy, isCopy: true }]);
});

const copy = (id: string, confirmedAt = 0): ChatMessage =>
  ({ id, from: "s1", to: "s2", text: id, confirmedAt });

/** As many messages of the Public Chat, which are no copies. */
function publicMessages(count: number) {
  return Array.from({ length: count }, (_, index) => message(`public ${index}`));
}

test("copies are dropped before all other messages, the oldest of them first", () => {
  const before = chatsWith(publicMessages(MOST_MESSAGES - 2));
  const batch = [copy("a"), copy("b"), copy("c")];

  const full = chatsAfter(before, { type: "copies", messages: batch });
  const after = chatsAfter(full, { type: "message", message: message("last") });

  expect(idsOf(full)).toEqual([...idsOf(before), "b", "c"]);
  expect(idsOf(after)).toEqual([...idsOf(before), "c", "last"]);
});

test("a copy never pushes out a message that is not one", () => {
  const before = chatsWith(publicMessages(MOST_MESSAGES));
  const batch = publicMessages(MOST_MESSAGES).map(({ id }) => copy(id));

  const after = chatsAfter(before, { type: "copies", messages: batch });

  expect(after.messages).toEqual(before.messages);
});

test("of the copies, those that arrived first are dropped first, whatever time they claim", () => {
  const before = chatsWith(publicMessages(MOST_MESSAGES - 2));
  const claiming = [copy("a", 9), copy("b", 9)];
  const full = chatsAfter(before, { type: "copies", messages: claiming });

  const after = chatsAfter(full, { type: "copies", messages: [{ ...copy("c", 1), from: "s3" }] });

  expect(idsOf(after)).toEqual([...idsOf(before), "b", "c"]);
});

test("copies that are too much go from the Seat that has sent the most, however late they come", () => {
  const before = chatsWith(publicMessages(MOST_MESSAGES - 4));
  const ofOthers = [{ ...copy("a"), from: "s3" }, { ...copy("b"), from: "s4" }];
  const ofOne = ["c", "d", "e", "f"].map((id) => copy(id));

  const kept = chatsAfter(before, { type: "copies", messages: ofOthers });
  const after = chatsAfter(kept, { type: "copies", messages: ofOne });

  expect(idsOf(after)).toEqual([...idsOf(before), "a", "b", "e", "f"]);
});

test("a message that the Moderator reads along keeps the time of its confirmation for the copy", () => {
  const read: ChatMessage = { ...copy("a"), confirmedAt: undefined, readAlong: true };
  const before = chatsWith([{ ...read, delivery: "failed" }]);

  const after = chatsAfter(before, { type: "delivered", id: "a", confirmedAt: 7 });

  expect(after.messages).toEqual([{ ...read, confirmedAt: 7, copyDue: true }]);
});
