// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { isTurnAddress } from "./turnRelay";

test.each([
  ["turn:turn.example:3478", true],
  ["turns:turn.example:5349?transport=tcp", true],
  ["https://turn.example", false],
  ["turn:turn.example:abc", false],
  ["turn:turn.example:70000", false],
  ["turn:turn.example?transport=ws", false],
  ["turn://turn.example:3478", false],
  ["turn:table@turn.example", false],
])("that %s is the address of a TURN relay is %s", (url, isAddress) => {
  expect(isTurnAddress(url)).toBe(isAddress);
});
