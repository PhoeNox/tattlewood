// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleSet } from "./roleSet";
import type { Rulebook } from "./rulebook";

export interface MissingName {
  kind: "roleType" | "team";
  id: string;
}

export function missingNames(roleSet: RoleSet, rulebook: Rulebook): MissingName[] {
  const nightEntries = [...roleSet.firstNight, ...roleSet.laterNights];
  const usedRoleTypes = roleSet.roles.map((role) => role.roleType);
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
