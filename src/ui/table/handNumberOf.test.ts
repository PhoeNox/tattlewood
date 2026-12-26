// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { theModerator } from "../../table/person";
import { handNumberOf } from "./handNumberOf";

test("a raised Hand has the number of its place in the order, that of the Moderator as well", () => {
  const raised = ["s2", theModerator, "s1"];

  const numbers = ["s1", "s2", "s3", theModerator].map((person) => handNumberOf(person, raised));

  expect(numbers).toEqual([3, 1, undefined, 2]);
});
