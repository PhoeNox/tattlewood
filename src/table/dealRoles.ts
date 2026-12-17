// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleId } from "../content/roleSet";
import type { TeamId } from "../content/rulebook";
import type { Game, Seat } from "./game";
import { noIdentity } from "./identity";
import { noMarkers } from "./markers";
import { noSnapshot } from "./snapshot";
import type { Random } from "./random";

export type DealRoles = { type: "dealRoles"; roles: readonly RoleId[] };

/**
 * Gives the chosen Roles to the Seats at random, each with the default Team of its Role Type.
 * Seats left over get none; Roles left over go to nobody. Nobody sees the new Roles until they are
 * shown again.
 */
export function dealRoles(game: Game, roles: readonly RoleId[], random: Random): Game {
  const shuffled = shuffle(roles, random);
  const seats = game.seats.map((seat, index) => dealTo(game, seat, shuffled[index]));
  return { ...game, seats, rolesDealtOut: false, everythingRevealed: false };
}

function dealTo(game: Game, seat: Seat, role: RoleId | undefined): Seat {
  const team = role === undefined ? undefined : defaultTeamOf(game, role);
  return { ...seat, ...noIdentity, ...noMarkers, ...noSnapshot, trueRole: role, team };
}

export function defaultTeamOf(game: Game, role: RoleId): TeamId | undefined {
  const roleType = game.roleSet?.roles.find((other) => other.id === role)?.roleType;
  return game.rulebook?.roleTypes.find((other) => other.id === roleType)?.defaultTeam;
}

/** Fisher and Yates: every order is equally likely. */
function shuffle<T>(items: readonly T[], random: Random): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}
