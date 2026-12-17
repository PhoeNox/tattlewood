// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { GameContent } from "./chooseGame";
import type { SeatIdentity } from "./identity";
import type { SeatLife } from "./life";
import type { PhaseState } from "./phase";

export type SeatId = string;

export interface Seat extends SeatIdentity, SeatLife {
  readonly id: SeatId;
  readonly playerName: string;
}

/** The authoritative state of a Room, held by the Moderator. Seats stand clockwise. */
export interface Game extends GameContent, PhaseState {
  readonly seats: readonly Seat[];
  /** Until then nobody sees a Role. */
  readonly rolesDealtOut: boolean;
}

export const emptyGame: Game = { seats: [], rolesDealtOut: false };
