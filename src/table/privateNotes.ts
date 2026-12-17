// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleId } from "../content/roleSet";
import type { SeatId } from "./game";

/** What a Player notes about the other Seats; it never leaves their browser. */
export interface PrivateNotes {
  readonly guesses: Readonly<Record<SeatId, RoleId>>;
  readonly notes: Readonly<Record<SeatId, string>>;
}

/** No Guess, or an empty note, takes the entry away. */
export type NoteChange =
  | { readonly seat: SeatId; readonly guess: RoleId | undefined }
  | { readonly seat: SeatId; readonly note: string };

export const noNotes: PrivateNotes = { guesses: {}, notes: {} };

export function changeNotes(notes: PrivateNotes, change: NoteChange): PrivateNotes {
  if ("guess" in change) {
    return { ...notes, guesses: withEntry(notes.guesses, change.seat, change.guess) };
  }
  return { ...notes, notes: withEntry(notes.notes, change.seat, change.note) };
}

function withEntry<T>(
  entries: Readonly<Record<SeatId, T>>, seat: SeatId, value: T | undefined,
): Record<SeatId, T> {
  const others = Object.fromEntries(Object.entries(entries).filter(([other]) => other !== seat));
  return value === undefined || value === "" ? others : { ...others, [seat]: value };
}
