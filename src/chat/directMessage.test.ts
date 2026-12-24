// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { LONGEST_CHAT_TEXT } from "./chatText";
import { readDirectMessage, writeDirectMessage } from "./directMessage";

const id = "0b7c4a52-6c1e-4f0b-9a53-1d2f3e4a5b6c";

test.each([
  { type: "message", id, gameNumber: 2, text: "Meet me at the harbour", readAlong: true },
  { type: "taken", id },
] as const)("a page reads the $type that another one has written", (message) => {
  const written = writeDirectMessage(message);

  expect(readDirectMessage(written)).toEqual(message);
});

test.each([
  ["no JSON", "Hello"],
  ["no record", "[]"],
  ["an unknown type", { type: "shout", id, gameNumber: 1, text: "Hello", readAlong: false }],
  ["no id", { type: "message", gameNumber: 1, text: "Hello", readAlong: false }],
  ["no game", { type: "message", id, text: "Hello", readAlong: false }],
  ["no word of reading along", { type: "message", id, gameNumber: 1, text: "Hello" }],
  ["an id that is not random", { type: "taken", id: "1" }],
  ["no text", { type: "message", id, gameNumber: 1, readAlong: false }],
  ["an empty text", { type: "message", id, gameNumber: 1, text: " ", readAlong: false }],
  ["too long a text", {
    type: "message", id, gameNumber: 1, text: "x".repeat(LONGEST_CHAT_TEXT + 1), readAlong: false,
  }],
])("a message with %s is not read", (_, message) => {
  const received = typeof message === "string" ? message : JSON.stringify(message);

  expect(readDirectMessage(received)).toBeUndefined();
});

test("only what a message consists of is read, and its text is cleaned", () => {
  const written = { type: "message", id, gameNumber: 1, readAlong: false };
  const message = { ...written, text: " a\u0000b ", from: "s1" };
  const received = JSON.stringify(message);

  expect(readDirectMessage(received)).toEqual({ ...written, text: "ab" });
});
