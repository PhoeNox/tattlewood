// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { readRoleSet, type RoleSet } from "../roleSet";
import { readRulebook, type Rulebook } from "../rulebook";
import type { ReadResult } from "../yamlFile";
import roleSetYaml from "./islandRoleSet.yaml?raw";
import rulebookYaml from "./islandRulebook.yaml?raw";

function contentOf<T>(result: ReadResult<T>): T {
  if (!result.accepted) throw new Error(JSON.stringify(result.errors));
  return result.content;
}

/** The invented test pair, read anew on every call so that no test can change another's copy. */
export function islandPair(): { rulebook: Rulebook; roleSet: RoleSet } {
  const rulebookRead = readRulebook(rulebookYaml);
  const roleSetRead = readRoleSet(roleSetYaml);
  return { rulebook: contentOf(rulebookRead), roleSet: contentOf(roleSetRead) };
}

/** The island Rulebook takes votes in turn; tests of votes all at once change only that. */
export function votingAllAtOnce(rulebook: Rulebook): Rulebook {
  return { ...rulebook, voting: { ...rulebook.voting, order: "allAtOnce" } };
}
