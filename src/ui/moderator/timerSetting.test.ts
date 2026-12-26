// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { rememberedTimer, rememberTimer } from "./timerSetting";

test.each([
  { minutes: 0, message: "Come" },
  { minutes: 2.5, message: "Come" },
  { minutes: 61, message: "Come" },
  { minutes: 3, message: "a".repeat(81) },
])("a stored Timer that nobody could enter is not offered: %o", (stored) => {
  rememberTimer(stored);

  expect(rememberedTimer("de")).toEqual({ minutes: 5, message: "Kommt zurück an den Tisch" });
});
