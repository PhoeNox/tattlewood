// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleId } from "../content/roles";
import type { SeatId } from "./game";

/** What a Player notes about the other Seats; it never leaves their browser. */
export interface PrivateNotes {
  readonly guesses: Readonly<Record<SeatId, RoleId>>;
  readonly notes: Readonly<Record<SeatId, string>>;
  /**
   * By the Player's own Seat, because two tabs of one browser may have different ones. Optional, so
   * that notes stored without any stay as they are.
   */
  readonly bluffs?: Readonly<Record<SeatId, RoleId>>;
}

/** No Guess, no Bluff or an empty note takes the entry away. */
export type NoteChange =
  | { readonly seat: SeatId; readonly guess: RoleId | undefined }
  | { readonly seat: SeatId; readonly note: string }
  | { readonly seat: SeatId; readonly bluff: RoleId | undefined };

export const noNotes: PrivateNotes = { guesses: {}, notes: {} };

export function changeNotes(notes: PrivateNotes, change: NoteChange): PrivateNotes {
  if ("bluff" in change) {
    return { ...notes, bluffs: withEntry(notes.bluffs ?? {}, change.seat, change.bluff) };
  }
  if ("guess" in change) {
    return { ...notes, guesses: withEntry(notes.guesses, change.seat, change.guess) };
  }
  return { ...notes, notes: withEntry(notes.notes, change.seat, change.note) };
}

/**
 * The Bluff to show at the own Seat. One that is the Believed Role pretends nothing, but is kept,
 * because that Role may change.
 */
export function bluffOf(
  { bluffs }: PrivateNotes, ownSeat: SeatId, believedRole: RoleId | undefined,
): RoleId | undefined {
  const bluff = bluffs?.[ownSeat];
  return bluff === believedRole ? undefined : bluff;
}

function withEntry<T>(
  entries: Readonly<Record<SeatId, T>>, seat: SeatId, value: T | undefined,
): Record<SeatId, T> {
  const others = Object.fromEntries(Object.entries(entries).filter(([other]) => other !== seat));
  return value === undefined || value === "" ? others : { ...others, [seat]: value };
}
