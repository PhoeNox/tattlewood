// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { defaultTeamOf } from "./dealRoles";
import type { Game, Seat } from "./game";

export type ShowRoles = { type: "showRoles" };

/** Fills what the Moderator left empty; values prepared beforehand stay. */
export function showRoles(game: Game): Game {
  const seats = game.seats.map((seat) => withBelievedValues(game, seat));
  return { ...game, seats, rolesDealtOut: true };
}

/**
 * A Believed Role other than the true one brings the Team of its Role Type, because the true Team
 * would give it away.
 */
function withBelievedValues(game: Game, seat: Seat): Seat {
  const believedRole = seat.believedRole ?? seat.trueRole;
  const isMistaken = believedRole !== undefined && believedRole !== seat.trueRole;
  const teamOfBelief = isMistaken ? defaultTeamOf(game, believedRole) : seat.team;
  const believedTeam = seat.believedTeam ?? teamOfBelief;
  return { ...seat, believedRole, believedTeam };
}
