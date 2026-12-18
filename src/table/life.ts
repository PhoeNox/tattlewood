// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import { recorded } from "./history";
import { renewLastVote } from "./lastVote";

/** A Pending Death is known only to the Moderator until they reveal it by changing it to dead. */
export type Life = "alive" | "pendingDeath" | "dead";

export interface SeatLife {
  /** A Seat without it is alive. */
  readonly life?: Life;
}

export type ChangeLife = { type: "changeLife"; seat: SeatId; life: Life };

/** The History learns of a death only once the Players do. */
export function changeLife(game: Game, { seat, life }: ChangeLife): Game {
  const before = game.seats.find((other) => other.id === seat);
  const seats = game.seats.map((other) => (other.id === seat ? { ...other, life } : other));
  const changed = { ...game, seats };
  if (before === undefined) return changed;
  const wasAlive = isAliveForPlayers(before);
  const isAlive = isAliveForPlayers({ life });
  if (wasAlive === isAlive) return changed;
  const { playerName } = before;
  if (!isAlive) return recorded(changed, { type: "died", playerName });
  const renewed = renewLastVote(changed, seat);
  return recorded(renewed, { type: "returned", playerName });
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
