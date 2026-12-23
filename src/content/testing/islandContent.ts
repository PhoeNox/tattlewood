// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { completeRoleSet, readRoleSet, type RoleSet } from "../roleSet";
import { readRulebook, type Rulebook } from "../rulebook";
import { contentOf } from "./contentOf";
import roleSetYaml from "./islandRoleSet.yaml?raw";
import rulebookYaml from "./islandRulebook.yaml?raw";

const ownRoles = roleSetYaml.slice(roleSetYaml.indexOf("\nroles:"));

/** The island Rulebook, which brings the Roles of the island Role Set itself. */
export const islandRulebookWithRoles = rulebookYaml + ownRoles;

/** The invented test pair, read anew on every call so that no test can change another's copy. */
export function islandPair(): { rulebook: Rulebook; roleSet: RoleSet } {
  const rulebookRead = readRulebook(rulebookYaml);
  const rulebook = contentOf(rulebookRead);
  const roleSetRead = readRoleSet(roleSetYaml, "island");
  const chosen = contentOf(roleSetRead);
  return { rulebook, roleSet: completeRoleSet(chosen, rulebook) };
}

/** The island Rulebook takes votes in turn; tests of votes all at once change only that. */
export function votingAllAtOnce(rulebook: Rulebook): Rulebook {
  return { ...rulebook, voting: { ...rulebook.voting, order: "allAtOnce" } };
}
