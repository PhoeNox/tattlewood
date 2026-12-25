// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Role, RoleId } from "../content/roles";
import type { RoleSet } from "../content/roleSet";
import type { RoleType, Rulebook, Team, TeamId } from "../content/rulebook";
import type { Text } from "../content/text";
import type { Game, SeatId } from "./game";

export interface PublicRole {
  readonly id: RoleId;
  readonly name: Text;
  readonly roleType: string;
  readonly ability: Text;
}

/**
 * What a Player needs to look up every Role; the Rulebook adds the names of Role Types and Teams.
 */
export interface PublicRoleSet {
  readonly name: Text;
  readonly roles: readonly PublicRole[];
  readonly roleTypes: readonly RoleType[];
  readonly teams: readonly Team[];
}

/** The part of a Player's view that concerns Roles. */
export interface RoleView {
  /** Also for a Seat that got no Role. */
  readonly rolesShown: boolean;
  readonly believedRole?: RoleId;
  readonly believedTeam?: TeamId;
  readonly roleSet?: PublicRoleSet;
}

export function roleViewFor(game: Game, seatId: SeatId): RoleView {
  const seat = game.seats.find((other) => other.id === seatId);
  const roleSet = game.roleSet && game.rulebook && publicRoleSet(game.roleSet, game.rulebook);
  if (!game.rolesShown || seat === undefined) {
    return { rolesShown: false, roleSet };
  }
  return {
    rolesShown: true,
    believedRole: seat.believedRole,
    believedTeam: seat.believedTeam,
    roleSet,
  };
}

/** Also for the Moderator, who looks up the same. */
export function publicRoleSet(roleSet: RoleSet, rulebook: Rulebook): PublicRoleSet {
  return {
    name: roleSet.name,
    roles: roleSet.roles.map(publicRole),
    roleTypes: rulebook.roleTypes.map(({ id, name, defaultTeam }) => ({ id, name, defaultTeam })),
    teams: rulebook.teams.map(({ id, name }) => ({ id, name })),
  };
}

function publicRole({ id, name, roleType, ability }: Role): PublicRole {
  return { id, name, roleType, ability };
}
