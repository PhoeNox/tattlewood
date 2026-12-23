// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleId } from "../content/roles";
import type { RoleSet } from "../content/roleSet";
import type { RoleType, Rulebook } from "../content/rulebook";

export interface RoleTypeCount {
  readonly roleType: RoleType;
  /** None when the Rulebook has no line for this number of Players. */
  readonly suggested: number | undefined;
  readonly chosen: number;
}

/** A Role chosen several times counts each time. */
export function roleTypeCounts(
  rulebook: Rulebook, roleSet: RoleSet, seatCount: number, chosen: readonly RoleId[],
): RoleTypeCount[] {
  const suggestion = rulebook.roleCounts.find((count) => count.players === seatCount);
  const chosenTypes = chosen.map((id) => roleSet.roles.find((role) => role.id === id)?.roleType);
  return rulebook.roleTypes.map((roleType) => ({
    roleType,
    suggested: suggestion?.perRoleType[roleType.id],
    chosen: chosenTypes.filter((id) => id === roleType.id).length,
  }));
}
