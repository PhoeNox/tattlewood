// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RolePicks } from "./rolePicks";
import type { RoleSet } from "./roleSet";
import type { Rulebook } from "./rulebook";

export interface MissingName {
  kind: "role" | "roleType" | "team";
  id: string;
}

export function missingNames(
  roleSet: RoleSet | RolePicks, rulebook: Rulebook,
): MissingName[] {
  if ("picks" in roleSet) return missing("role", roleSet.picks, rulebook.roles);
  const nightEntries = [...roleSet.firstNight, ...roleSet.laterNights];
  const wokenRoleTypes = nightEntries.flatMap(({ wakes }) =>
    wakes && "roleType" in wakes ? [wakes.roleType] : []);
  const usedRoleTypes = [...roleSet.roles.map((role) => role.roleType), ...wokenRoleTypes];
  const usedTeams = nightEntries.flatMap(({ wakes }) =>
    wakes && "team" in wakes ? [wakes.team] : []);
  return [
    ...missing("roleType", usedRoleTypes, rulebook.roleTypes),
    ...missing("team", usedTeams, rulebook.teams),
  ];
}

function missing(kind: MissingName["kind"], used: string[], defined: { id: string }[]) {
  const definedIds = new Set(defined.map((definition) => definition.id));
  return [...new Set(used)].filter((id) => !definedIds.has(id)).map((id) => ({ kind, id }));
}
