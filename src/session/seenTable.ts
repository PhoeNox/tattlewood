// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isHandRefused, withHandUnderWay } from "../table/handUnderWay";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import type { Clock } from "./clock";
import type { ActionNumber } from "./messages";
import { writable, type Readable } from "./readable";

/** The table as the Player sees it: the Moderator's last view, changed by a click under way. */
export interface SeenTable {
  readonly view: Readable<PlayerView | undefined>;
  /**
   * For a while after the Moderator did not accept the hand, at most until the next click or until
   * the hand can be raised or lowered again.
   */
  readonly clickCameTooLate: Readable<boolean>;
  /** Takes over a view of the Moderator, which contains the actions up to that number. */
  readonly show: (view: PlayerView, lastAction: ActionNumber) => void;
  /**
   * Shows the action at once and returns the number to send it with, or does nothing and returns
   * undefined while the Moderator is away.
   */
  readonly act: (action: PlayerAction) => ActionNumber | undefined;
  /** Drops the click under way, whose answer will never come. Lasts until the next view. */
  readonly moderatorLeft: () => void;
}

export const LATE_NOTE_MS = 5_000;

export function openSeenTable(clock: Clock): SeenTable {
  const view = writable<PlayerView | undefined>(undefined);
  const clickCameTooLate = writable(false);
  let told: PlayerView | undefined;
  let isModeratorHere = false;
  let lastNumber: ActionNumber = 0;
  /** Only the last one, because it alone says how the hand shall be. */
  let underWay: { number: ActionNumber; action: PlayerAction } | undefined;
  let stopNoteTimer = () => {};

  function refresh() {
    view.set(told && underWay ? withHandUnderWay(told, underWay.action) : told);
  }

  function clearNote() {
    stopNoteTimer();
    clickCameTooLate.set(false);
  }

  function noteLateClick() {
    stopNoteTimer();
    clickCameTooLate.set(true);
    stopNoteTimer = clock.after(LATE_NOTE_MS, clearNote);
  }

  function show(next: PlayerView, lastAction: ActionNumber) {
    told = next;
    isModeratorHere = true;
    if (next.ownHand === "canRaise" || next.ownHand === "canLower") clearNote();
    if (underWay !== undefined && underWay.number <= lastAction) {
      if (isHandRefused(next, underWay.action)) noteLateClick();
      underWay = undefined;
    }
    refresh();
  }

  function act(action: PlayerAction) {
    if (!isModeratorHere) return undefined;
    clearNote();
    lastNumber += 1;
    underWay = { number: lastNumber, action };
    refresh();
    return lastNumber;
  }

  function moderatorLeft() {
    isModeratorHere = false;
    underWay = undefined;
    refresh();
  }

  return { view, clickCameTooLate, show, act, moderatorLeft };
}
