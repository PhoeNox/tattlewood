// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { writable } from "./readable";

test("a value that a listener sets while it is told of another one is the last that all hear", () => {
  const count = writable(0);
  count.subscribe((value) => {
    if (value === 1) count.set(2);
  });
  let last: number | undefined;
  count.subscribe((value) => (last = value));

  count.set(1);

  expect(last).toBe(2);
});
