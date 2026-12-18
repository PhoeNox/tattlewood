// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { defaultTeamOf } from "./dealRoles";
import type { Game, Seat } from "./game";

export type ShowRoles = { type: "showRoles" };

/** Fills what the Moderator left empty; values prepared beforehand stay. */
export function showRoles(game: Game): Game {
  const seats = game.seats.map((seat) => withBelievedValues(game, seat));
  return { ...game, seats, rolesShown: true };
}

/**
 * The Team shown is that of the Role Type of the Believed Role, because the true Team could give
 * a Believed Role or a secret change of Team away.
 */
function withBelievedValues(game: Game, seat: Seat): Seat {
  const believedRole = seat.believedRole ?? seat.trueRole;
  const teamOfRole = believedRole === undefined ? undefined : defaultTeamOf(game, believedRole);
  const believedTeam = seat.believedTeam ?? teamOfRole;
  return { ...seat, believedRole, believedTeam };
}
