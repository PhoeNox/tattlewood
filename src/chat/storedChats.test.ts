// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { theModerator } from "../table/person";
import type { ChatMessage, Chats } from "./chats";
import { toStore, withStored } from "./storedChats";

const toTable = (id: string): ChatMessage => ({ id, from: "s3", to: "table", text: id });
const fromBen = (id: string): ChatMessage => ({ id, from: "s2", to: "s1", text: id });

function chats(messages: readonly ChatMessage[], more: Partial<Chats> = {}): Chats {
  return { gameNumber: 1, seatingNumber: 2, handOvers: { s1: 0, s2: 0 }, messages, lastRead: {}, ...more };
}

test("a tab stores only the Player Chats, beside what was read in all Chats", () => {
  const lastRead = { table: "a", [theModerator]: "b", s2: "c" };
  const toModerator: ChatMessage = { id: "b", from: "s1", to: theModerator, text: "b" };
  const fromModerator: ChatMessage = { id: "d", from: theModerator, to: "s1", text: "d" };
  const known = chats([toTable("a"), toModerator, fromBen("c"), fromModerator], { lastRead });

  expect(toStore(known, undefined)).toEqual(chats([fromBen("c")], { lastRead }));
});

test("the stored Player Chats and hand-overs take the place of those a tab knew", () => {
  const known = chats([toTable("a"), fromBen("old")], { lastRead: { s2: "old" } });
  const stored = chats([fromBen("new")], { handOvers: { s1: 0, s2: 1 }, lastRead: { s2: "new" } });

  expect(withStored(known, stored)).toEqual(
    { ...stored, messages: [toTable("a"), fromBen("new")] },
  );
});

test("what is stored of another game or of an older table changes nothing", () => {
  const known = chats([toTable("a")]);
  const ofOtherGame = chats([fromBen("b")], { gameNumber: 2, lastRead: { table: "a" } });
  const ofOlderTable = chats([fromBen("b")], { seatingNumber: 1 });

  expect(withStored(known, ofOtherGame)).toBe(known);
  expect(withStored(known, ofOlderTable)).toBe(known);
});

test.each([
  { own: "a", other: "b", read: "b" },
  { own: "b", other: "a", read: "b" },
  { own: "b", other: undefined, read: "b" },
  { own: undefined, other: "a", read: "a" },
  { own: "a", other: "not told yet", read: "a" },
  { own: "no longer kept", other: "a", read: "a" },
])("of $own, read here, and $other, read in another tab, $read counts", ({ own, other, read }) => {
  const known = chats([toTable("a"), toTable("b")], { lastRead: { table: own } });
  const stored = chats([], { lastRead: { table: other } });

  expect(withStored(known, stored).lastRead.table).toBe(read);
  if (other !== "not told yet") expect(toStore(known, stored).lastRead.table).toBe(read);
});

test("a Player Chat has no say in how far another Chat was read, even with the same id", () => {
  const known = chats([fromBen("b"), toTable("a"), toTable("b")], { lastRead: { table: "b" } });
  const stored = chats([fromBen("b")], { lastRead: { table: "a" } });

  expect(withStored(known, stored).lastRead.table).toBe("b");
  expect(toStore(known, stored).lastRead.table).toBe("b");
});

test("a tab leaves the mark at a message that only another tab was told of, until it reads the Chat itself", () => {
  const known = chats([toTable("a")], { lastRead: { table: "a" } });
  const stored = chats([], { lastRead: { table: "b" } });

  expect(toStore(known, stored).lastRead).toEqual({ table: "b" });
  expect(toStore(known, stored, "table").lastRead).toEqual({ table: "a" });
  expect(toStore(known, { ...stored, gameNumber: 0 }).lastRead).toEqual({ table: "a" });
});
