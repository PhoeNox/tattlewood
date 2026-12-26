// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import type { RunningTalk } from "../../talk/talks";
import { bringsNewcomer } from "./onNewcomer.svelte";

const talk: RunningTalk = { id: "t1", people: ["s1", "s2"] };

test.each<[string, RunningTalk | undefined, RunningTalk | undefined, boolean]>([
  ["someone joins the talk", talk, { ...talk, people: ["s1", "s2", "s3"] }, true],
  ["another talk begins", talk, { ...talk, id: "t2" }, true],
  ["the first talk begins", undefined, talk, true],
  ["someone leaves the talk", talk, { ...talk, people: ["s1"] }, false],
  ["the talk ends", talk, undefined, false],
])("whether there is a newcomer when %s", (_, before, after, expected) => {
  const isNews = bringsNewcomer(before, after);

  expect(isNews).toBe(expected);
});
