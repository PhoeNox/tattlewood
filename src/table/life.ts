// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";

/** A Pending Death is known only to the Moderator until they reveal it by changing it to dead. */
export type Life = "alive" | "pendingDeath" | "dead";

export interface SeatLife {
  /** A Seat without it is alive. */
  readonly life?: Life;
}

export type ChangeLife = { type: "changeLife"; seat: SeatId; life: Life };

export function changeLife(game: Game, { seat, life }: ChangeLife): Game {
  const seats = game.seats.map((other) => (other.id === seat ? { ...other, life } : other));
  return { ...game, seats };
}

export function lifeOf(seat: SeatLife): Life {
  return seat.life ?? "alive";
}

/**
 * Whatever a Player sees or counts asks here, because a Pending Death must look alive to them
 * everywhere; anything else would give the death away.
 */
export function isAliveForPlayers(seat: SeatLife): boolean {
  return lifeOf(seat) !== "dead";
}
