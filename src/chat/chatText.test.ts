// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { chatText, LONGEST_CHAT_TEXT } from "./chatText";

const longest = "x".repeat(LONGEST_CHAT_TEXT);

test.each([
  { typed: "Who was awake?", taken: "Who was awake?" },
  { typed: "  Two\n\tlines 🐺 \n", taken: "Two\n\tlines 🐺" },
  { typed: "<b>bold</b>", taken: "<b>bold</b>" },
  { typed: longest, taken: longest },
  { typed: `${longest}x`, taken: undefined },
  { typed: " \n ", taken: undefined },
  { typed: "", taken: undefined },
  { typed: "a\u0000b\uD83Dc", taken: "abc" },
  { typed: "\u0000", taken: undefined },
])("the text $typed is taken as $taken", ({ typed, taken }) => {
  expect(LONGEST_CHAT_TEXT).toBe(500);
  expect(chatText(typed)).toBe(taken);
});
