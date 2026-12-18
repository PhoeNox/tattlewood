// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { readPlayerMessage } from "./messages";

test.each([
  "not json",
  "null",
  JSON.stringify({ type: "unknown", playerName: "Anna" }),
  JSON.stringify({ type: "hello" }),
  JSON.stringify({ type: "hello", playerName: 7 }),
  JSON.stringify({ type: "hello", playerName: "  " }),
  JSON.stringify({ type: "hello", playerName: "Anna", seatProof: 7 }),
  JSON.stringify({ type: "act" }),
  JSON.stringify({ type: "act", action: { type: "deleteSeat", seat: "s1" } }),
  JSON.stringify({ type: "act", action: { type: "raiseHand", raised: "yes" } }),
])("the message %j of a Player is not accepted", (text) => {
  expect(readPlayerMessage(text)).toBeUndefined();
});

test("the name in a hello is taken without the spaces around it", () => {
  const text = JSON.stringify({ type: "hello", playerName: " Anna ", seatProof: "proof" });

  expect(readPlayerMessage(text)).toEqual({ type: "hello", playerName: "Anna", seatProof: "proof" });
});

test("an action passes with nothing but its own fields", () => {
  const action = { type: "raiseHand", raised: true };
  const text = JSON.stringify({ type: "act", action: { ...action, seat: "s2" } });

  expect(readPlayerMessage(text)).toEqual({ type: "act", action });
});
