// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { timeLeftText } from "./timeLeftText";

test("the time left counts a second until it has passed", () => {
  const texts = [600_000, 61_500, 61_000, 59_000, 1].map(timeLeftText);

  expect(texts).toEqual(["10:00", "1:02", "1:01", "0:59", "0:01"]);
});
