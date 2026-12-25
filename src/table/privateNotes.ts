// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleId } from "../content/roles";
import type { SeatId } from "./game";

/** A few words of a Player's own at a Seat, such as what was claimed there. */
export interface ShortNote {
  /** Unique among the notes on one Seat. */
  readonly id: number;
  readonly text: string;
}

/** What a Player notes about the Seats; it never leaves their browser. */
export interface PrivateNotes {
  readonly guesses: Readonly<Record<SeatId, RoleId>>;
  /** A Seat without any has no entry. */
  readonly notes: Readonly<Record<SeatId, readonly ShortNote[]>>;
  /**
   * By the Player's own Seat, because two tabs of one browser may have different ones. Optional, so
   * that notes stored without any stay as they are.
   */
  readonly bluffs?: Readonly<Record<SeatId, RoleId>>;
}

/** As a browser may still hold them, from when a Seat had one text instead of short notes. */
export type StoredNotes = Omit<PrivateNotes, "notes"> & {
  readonly notes: Readonly<Record<SeatId, string | readonly ShortNote[]>>;
};

/** No Guess or no Bluff takes the entry away. */
export type NoteChange =
  | { readonly seat: SeatId; readonly guess: RoleId | undefined }
  | { readonly seat: SeatId; readonly addNote: string }
  | { readonly seat: SeatId; readonly removeNote: number }
  | { readonly seat: SeatId; readonly bluff: RoleId | undefined };

export const noNotes: PrivateNotes = { guesses: {}, notes: {} };

export function changeNotes(notes: PrivateNotes, change: NoteChange): PrivateNotes {
  if ("bluff" in change) {
    return { ...notes, bluffs: withEntry(notes.bluffs ?? {}, change.seat, change.bluff) };
  }
  if ("guess" in change) {
    return { ...notes, guesses: withEntry(notes.guesses, change.seat, change.guess) };
  }
  const before = notes.notes[change.seat] ?? [];
  const after = "addNote" in change
    ? withNote(before, change.addNote)
    : before.filter(({ id }) => id !== change.removeNote);
  const left = after.length > 0 ? after : undefined;
  return { ...notes, notes: withEntry(notes.notes, change.seat, left) };
}

export function withShortNotes(stored: StoredNotes): PrivateNotes {
  const notes = Object.entries(stored.notes).flatMap(([seat, kept]) => {
    const short = typeof kept === "string" ? fromText(kept) : kept;
    return short.length > 0 ? [[seat, short] as const] : [];
  });
  return { ...stored, notes: Object.fromEntries(notes) };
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

function fromText(text: string): ShortNote[] {
  const trimmed = text.trim();
  return trimmed === "" ? [] : withNote([], trimmed);
}

function withNote(before: readonly ShortNote[], text: string): ShortNote[] {
  const id = Math.max(0, ...before.map((note) => note.id)) + 1;
  return [...before, { id, text }];
}

function withEntry<T>(
  entries: Readonly<Record<SeatId, T>>, seat: SeatId, value: T | undefined,
): Record<SeatId, T> {
  const others = Object.fromEntries(Object.entries(entries).filter(([other]) => other !== seat));
  return value === undefined ? others : { ...others, [seat]: value };
}
