// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { writable, type Readable } from "../shared/readable";
import { changeNotes, noNotes, type NoteChange, type PrivateNotes } from "../table/privateNotes";
import type { KeptNotes, PlayerStorage } from "./playerStorage";

/**
 * The Guesses, the Bluff and the notes of the Player at this page: kept in their browser, shared
 * with its other tabs, and forgotten with the game or the Seat they belong to.
 */
export interface OwnNotes {
  readonly notes: Readable<PrivateNotes>;
  readonly note: (change: NoteChange) => void;
  /** Takes the game of each view; a new one, also after a return, begins without notes. */
  readonly followGame: (gameNumber: number) => void;
  /**
   * For a Seat that was deleted or handed to someone else, and for a closed Room. Nothing can be
   * noted from then on.
   */
  readonly forget: () => void;
  /** What is stored stays as it is, for the next time the page is opened. */
  readonly close: () => void;
}

export function openOwnNotes(
  storage: Pick<
    PlayerStorage, "notes" | "keepNotes" | "forgetNotes" | "onNotesChangedElsewhere"
  >,
): OwnNotes {
  let kept: KeptNotes = storage.notes() ?? { notes: noNotes };
  const notes = writable(kept.notes);
  let isForgotten = false;
  const stopFollowing = storage.onNotesChangedElsewhere(readAnew);

  /**
   * Another tab may have changed the notes. It forgets them when its own Seat is deleted; this one
   * may have another Seat, and otherwise hears of it itself.
   */
  function readAnew() {
    kept = storage.notes() ?? kept;
    notes.set(kept.notes);
  }

  function keep(next: KeptNotes) {
    kept = next;
    storage.keepNotes(next);
    notes.set(next.notes);
  }

  function note(change: NoteChange) {
    if (isForgotten) return;
    readAnew();
    const changed = changeNotes(kept.notes, change);
    keep({ ...kept, notes: changed });
  }

  function followGame(gameNumber: number) {
    readAnew();
    if (gameNumber !== kept.gameNumber) {
      keep({ gameNumber, notes: noNotes });
    }
  }

  function forget() {
    isForgotten = true;
    storage.forgetNotes();
    notes.set(noNotes);
  }

  return { notes, note, followGame, forget, close: stopFollowing };
}
