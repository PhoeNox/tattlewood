// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { allowance, type Limit } from "../shared/allowance";
import type { Clock } from "../shared/clock";
import type { SeatId } from "../table/game";
import type { PlayerAction } from "../table/playerAction";
import type { ActionNumber } from "./messages";
import type { SeatedPage } from "./seatedPages";

/**
 * How often a Seat may act, so that a changed page cannot slow down the Room. Far above what a
 * Player does by hand, also one who changes their mind just before the lock.
 */
export const ACTION_LIMIT: Limit = { uses: 40, milliseconds: 2_000 };

/** Takes the actions of the seated pages and sees to it that each page gets an answer. */
export interface SeatActions {
  readonly take: (page: SeatedPage, number: ActionNumber, action: PlayerAction) => void;
  /** The last one from this page, also if it changed nothing or was dropped; 0 for none. */
  readonly lastOf: (page: SeatedPage) => ActionNumber;
}

export function openSeatActions(
  clock: Clock,
  act: (seat: SeatId, action: PlayerAction) => boolean,
  /** Shows the game to this page alone. */
  answer: (page: SeatedPage) => void,
): SeatActions {
  const mayAct = allowance(clock, ACTION_LIMIT);
  const lastActions = new WeakMap<SeatedPage, ActionNumber>();
  const owedAnswers = new WeakSet<SeatedPage>();

  /** One answer for all actions dropped meanwhile, so that the answers are no flood themselves. */
  function answerLater(page: SeatedPage) {
    if (owedAnswers.has(page)) return;
    owedAnswers.add(page);
    clock.after(ACTION_LIMIT.milliseconds, () => {
      owedAnswers.delete(page);
      answer(page);
    });
  }

  /** The Player waits for an answer, also when there is no news for the others. */
  function take(page: SeatedPage, number: ActionNumber, action: PlayerAction) {
    lastActions.set(page, number);
    if (!mayAct(page.seat)) {
      answerLater(page);
    } else if (!act(page.seat, action)) {
      answer(page);
    }
  }

  return { take, lastOf: (page) => lastActions.get(page) ?? 0 };
}
