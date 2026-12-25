// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { report } from "./report.js";

test("a fault is told with window size and what was laid out in it", () => {
  const window = { width: 1024, height: 768, scale: 1 };
  const enlarged = { width: 911, height: 512, scale: 1.5 };
  const results = [
    { window, subject: "4 people, large overlay", findings: [{ faults: [] }] },
    { window, subject: "5 people, large overlay", findings: [{ faults: ["too wide", "too high"] }] },
    { window: enlarged, subject: "1 person, small overlay", findings: [{ faults: ["cut off"] }] },
  ];

  const { layouts, faulty, lines } = report(results);

  expect(layouts).toBe(3);
  expect(faulty).toBe(2);
  expect(lines).toEqual([
    "1024x768, 5 people, large overlay: too wide; too high",
    "911x512 at 150%, 1 person, small overlay: cut off",
  ]);
});

test("the same subject is told once for all table areas in which it has faults", () => {
  const window = { width: 1920, height: 1080, scale: 1 };
  const findings = [
    { tableArea: { width: 300, height: 760 }, faults: [] },
    { tableArea: { width: 303.37, height: 760 }, faults: ["3 rows"] },
    { tableArea: { width: 306.74, height: 760 }, faults: ["4 rows"] },
  ];

  const { layouts, faulty, lines } = report([{ window, subject: "7 people, large overlay", findings }]);

  expect(layouts).toBe(3);
  expect(faulty).toBe(2);
  expect(lines).toEqual([
    "1920x1080, 7 people, large overlay, table area 303.37x760 (and 1 more): 3 rows",
  ]);
});
