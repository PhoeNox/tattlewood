// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { LONGEST_PLAYER_NAME, readPlayerMessage } from "./messages";

const presence = { id: "page", openedAt: 7 };
const raising = { type: "raiseHand", raised: true, attempt: 1 };

test.each([
  "not json",
  "null",
  JSON.stringify({ type: "unknown", playerName: "Anna", presence }),
  JSON.stringify({ type: "hello", presence }),
  JSON.stringify({ type: "hello", playerName: 7, presence }),
  JSON.stringify({ type: "hello", playerName: "  ", presence }),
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
])("the name $typed is taken as $taken", ({ typed, taken }) => {
  const text = JSON.stringify({ type: "hello", playerName: typed, presence });

  expect(readPlayerMessage(text)).toMatchObject({ playerName: taken });
});

test("an action passes with nothing but its own fields", () => {
  const text = JSON.stringify({ type: "act", number: 1, action: { ...raising, seat: "s2" } });

  expect(readPlayerMessage(text)).toEqual({ type: "act", number: 1, action: raising });
});
