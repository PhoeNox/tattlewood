// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleId } from "../content/roleSet";
import type { TeamId } from "../content/rulebook";
import type { Game, Seat, SeatId } from "./game";
import { differingBeliefs } from "./identity";

/** The Believed Role is there only where it differs from the True Role. */
export interface RevealedRole {
  readonly seat: SeatId;
  readonly trueRole?: RoleId;
  readonly believedRole?: RoleId;
  readonly team?: TeamId;
}

/** The part of a Player's view that concerns the end of the game. */
export interface EndView {
  readonly winner?: TeamId;
  readonly revealedRoles?: readonly RevealedRole[];
}

export function endViewFor(game: Game): EndView {
  const revealedRoles = game.everythingRevealed ? game.seats.map(revealedRole) : undefined;
  return { winner: game.winner, revealedRoles };
}

function revealedRole(seat: Seat): RevealedRole {
  const { believedRole } = differingBeliefs(seat);
  return { seat: seat.id, trueRole: seat.trueRole, believedRole, team: seat.team };
}
