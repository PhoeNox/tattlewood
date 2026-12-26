// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { LONGEST_PLAYER_NAME, readModeratorMessage, readPlayerMessage } from "./messages";

const presence = { id: "page", openedAt: 7 };
const messageId = "3f0c2a1e-9b47-4d58-8c61-7e2d5a90b4f3";
const raising = { type: "raiseHand", raised: true, attempt: 1 };

test.each([
  "not json",
  "null",
  JSON.stringify({ type: "unknown", playerName: "Anna", presence }),
  JSON.stringify({ type: "hello", presence }),
  JSON.stringify({ type: "hello", playerName: 7, presence }),
  JSON.stringify({ type: "hello", playerName: "  ", presence }),
  JSON.stringify({ type: "hello", playerName: " \u0000 ", presence }),
  JSON.stringify({ type: "hello", playerName: "Anna", seatProof: 7, presence }),
  JSON.stringify({ type: "hello", playerName: "Anna" }),
  JSON.stringify({ type: "hello", playerName: "Anna", presence: { ...presence, id: 7 } }),
  JSON.stringify({
    type: "hello", playerName: "Anna", presence: { ...presence, id: "x".repeat(101) },
  }),
  JSON.stringify({ type: "hello", playerName: "Anna", presence: { id: "page" } }),
  JSON.stringify({ type: "act", number: 1 }),
  JSON.stringify({ type: "act", number: 1, action: { type: "deleteSeat", seat: "s1" } }),
  JSON.stringify({ type: "act", number: 1, action: { ...raising, raised: "yes" } }),
  JSON.stringify({ type: "act", number: 1, action: { ...raising, attempt: undefined } }),
  JSON.stringify({ type: "act", number: "1", action: raising }),
  JSON.stringify({ type: "askTime", askedAt: "now" }),
  JSON.stringify({ type: "signal", signal: "offer" }),
  JSON.stringify({ type: "signal", to: "page", signal: 7 }),
  JSON.stringify({ type: "talk" }),
  JSON.stringify({ type: "talk", action: { type: "end" } }),
  JSON.stringify({ type: "talk", action: { type: "ask", to: 7 } }),
  JSON.stringify({ type: "talk", action: { type: "withdraw" } }),
  JSON.stringify({ type: "talk", action: { type: "answer", from: "s1" } }),
  JSON.stringify({ type: "talk", action: { type: "answer", accepted: true } }),
  JSON.stringify({ type: "talk", action: { type: "join" } }),
  JSON.stringify({ type: "talk", action: { type: "reportSeparation", from: "s1" } }),
  JSON.stringify({ type: "talk", action: { type: "reportSeparation", talk: "t1" } }),
  JSON.stringify({ type: "chat", to: "table", text: "Hello" }),
  JSON.stringify({ type: "chat", id: "m1", to: "table", text: "Hello" }),
  JSON.stringify({ type: "chat", id: `${messageId}\u0000`, to: "table", text: "Hello" }),
  JSON.stringify({ type: "chat", id: messageId, text: "Hello" }),
  JSON.stringify({ type: "chat", id: messageId, to: "s2", text: "Hello" }),
  JSON.stringify({ type: "chat", id: messageId, to: "table", text: 7 }),
  JSON.stringify({ type: "chat", id: messageId, to: "table", text: " " }),
])("the message %j of a Player is not accepted", (text) => {
  expect(readPlayerMessage(text)).toBeUndefined();
});

test("the name in a hello is taken without the spaces around it", () => {
  const hello = { type: "hello", playerName: "Anna", seatProof: "proof", presence };
  const text = JSON.stringify({ ...hello, playerName: " Anna " });

  expect(readPlayerMessage(text)).toEqual(hello);
});

test.each([
  { typed: "x".repeat(LONGEST_PLAYER_NAME), taken: "x".repeat(LONGEST_PLAYER_NAME) },
  { typed: "x".repeat(LONGEST_PLAYER_NAME + 1), taken: "x".repeat(LONGEST_PLAYER_NAME) },
  { typed: `${"x".repeat(LONGEST_PLAYER_NAME - 1)}🐺`, taken: "x".repeat(LONGEST_PLAYER_NAME - 1) },
  { typed: `${"\u0000".repeat(LONGEST_PLAYER_NAME)} Anna\uD83D`, taken: "Anna" },
])("the name $typed is taken as $taken", ({ typed, taken }) => {
  const text = JSON.stringify({ type: "hello", playerName: typed, presence });

  expect(readPlayerMessage(text)).toMatchObject({ playerName: taken });
});

test.each([raising, { type: "moveHand", raised: true }])("the action %j passes with nothing but its own fields", (action) => {
  const text = JSON.stringify({ type: "act", number: 1, action: { ...action, seat: "s2" } });

  expect(readPlayerMessage(text)).toEqual({ type: "act", number: 1, action });
});

test("a message to the table passes without a sender, a name or a Phase", () => {
  const chat = { type: "chat", id: messageId, to: "table", text: "Hello" };
  const posing = { from: "moderator", senderName: "Ben", phase: { kind: "day", number: 1 } };
  const text = JSON.stringify({ ...chat, ...posing });

  expect(readPlayerMessage(text)).toEqual(chat);
});

const copy = { id: messageId, to: "s2", handOvers: 1, text: "Meet me", age: 5.5 };
const copies = (changed: object, frame: object = {}) =>
  JSON.stringify({
    type: "chatCopies", gameNumber: 2, messages: [{ ...copy, ...changed }], ...frame,
  });

test.each([
  ["no game", copies({}, { gameNumber: undefined })],
  ["no list", copies({}, { messages: copy })],
  ["something else in the list", copies({}, { messages: [copy, "copy"] })],
  ["an id that is not random", copies({ id: "1" })],
  ["no receiver", copies({ to: 7 })],
  ["no hand-overs", copies({ handOvers: undefined })],
  ["no text", copies({ text: 7 })],
  ["an empty text", copies({ text: " " })],
  ["no age", copies({ age: undefined })],
  ["an age that is no number", copies({ age: "old" })],
  ["an age that lies in the future", copies({ age: -1 })],
  ["an endless age", copies({}).replace('"age":5.5', '"age":1e999')],
  ["a Phase of no known kind", copies({ phase: { kind: "dusk", number: 1 } })],
  ["a Phase without a number", copies({ phase: { kind: "day" } })],
  ["something else for the Phase", copies({ phase: "day" })],
])("copies with %s are not read", (_, message) => {
  expect(readPlayerMessage(message)).toBeUndefined();
});

test("copies pass with nothing but their own fields, also one without a Phase", () => {
  const phase = { kind: "night", number: 2 };
  const written = [{ ...copy, from: "s3", phase: { ...phase, entry: 1 } }, copy];
  const message = copies({}, { messages: written });

  expect(readPlayerMessage(message)).toEqual({
    type: "chatCopies", gameNumber: 2, messages: [{ ...copy, phase }, copy],
  });
});

const notice = { type: "chatNotice", gameNumber: 2, to: "s2", handOvers: 1 };
const noticeWith = (changed: object) => JSON.stringify({ ...notice, ...changed });

test.each([
  ["no game", noticeWith({ gameNumber: undefined })],
  ["no receiver", noticeWith({ to: 7 })],
  ["no hand-overs", noticeWith({ handOvers: undefined })],
])("a notice with %s is not read", (_, message) => {
  expect(readPlayerMessage(message)).toBeUndefined();
});

test("a notice passes with nothing but its own fields", () => {
  const message = noticeWith({ from: "s3", text: "Meet me" });

  expect(readPlayerMessage(message)).toEqual(notice);
});

test("the view from a page of an earlier version, which knows no Hands, has none raised", () => {
  const message = JSON.stringify({ type: "view", view: { gameNumber: 2 } });

  expect(readModeratorMessage(message))
    .toEqual({ type: "view", view: { gameNumber: 2, raisedHands: [] } });
});
