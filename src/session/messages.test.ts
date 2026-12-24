// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { LONGEST_PLAYER_NAME, readPlayerMessage } from "./messages";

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

test("an action passes with nothing but its own fields", () => {
  const text = JSON.stringify({ type: "act", number: 1, action: { ...raising, seat: "s2" } });

  expect(readPlayerMessage(text)).toEqual({ type: "act", number: 1, action: raising });
});

test("a message to the table passes without a sender, a name or a Phase", () => {
  const chat = { type: "chat", id: messageId, to: "table", text: "Hello" };
  const posing = { from: "moderator", senderName: "Ben", phase: { kind: "day", number: 1 } };
  const text = JSON.stringify({ ...chat, ...posing });

  expect(readPlayerMessage(text)).toEqual(chat);
});

const copy = { id: messageId, to: "s2", handOvers: 1, text: "Meet me", confirmedAt: 5.5 };
const copies = (changed: object, frame: object = {}) =>
  JSON.stringify({ type: "chatCopies", gameNumber: 2, messages: [{ ...copy, ...changed }], ...frame });

test.each([
  ["no game", copies({}, { gameNumber: undefined })],
  ["no list", copies({}, { messages: copy })],
  ["something else in the list", copies({}, { messages: [copy, "copy"] })],
  ["an id that is not random", copies({ id: "1" })],
  ["no receiver", copies({ to: 7 })],
  ["no hand-overs", copies({ handOvers: undefined })],
  ["no text", copies({ text: 7 })],
  ["an empty text", copies({ text: " " })],
  ["no time of the confirmation", copies({ confirmedAt: undefined })],
  ["a time that is no number", copies({ confirmedAt: "noon" })],
  ["a time before 1970", copies({ confirmedAt: -1 })],
  ["an endless time", copies({}).replace('"confirmedAt":5.5', '"confirmedAt":1e999')],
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
