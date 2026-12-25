// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleType } from "../../content/rulebook";
import type { PublicRole, PublicRoleSet } from "../../table/roleView";

export interface RoleGroup {
  readonly roleType: RoleType;
  readonly roles: readonly PublicRole[];
}

/** In the order of the Rulebook, without the Role Types of which there is no Role. */
export function rolesByType({ roleTypes, roles }: PublicRoleSet): RoleGroup[] {
  return roleTypes
    .map((roleType) => ({ roleType, roles: roles.filter((role) => role.roleType === roleType.id) }))
    .filter(({ roles }) => roles.length > 0);
}
