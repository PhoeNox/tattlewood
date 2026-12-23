// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PeerLink } from "../connection/room";
import type { SeatId } from "../table/game";
import type { PlayerAction } from "../table/playerAction";
import { allowance, type Limit } from "./allowance";
import type { Clock } from "./clock";
import type { ActionNumber } from "./messages";

/**
 * How often a Seat may act, so that a changed page cannot slow down the Room. Far above what a
 * Player does by hand, also one who changes their mind just before the lock.
 */
export const ACTION_LIMIT: Limit = { uses: 40, milliseconds: 2_000 };

/** Takes the actions of the seated pages and sees to it that each page gets an answer. */
export interface SeatActions {
  readonly take: (link: PeerLink, seat: SeatId, number: ActionNumber, action: PlayerAction) => void;
  /** The last one received on this link, also if it changed nothing or was dropped; 0 for none. */
  readonly lastOn: (link: PeerLink) => ActionNumber;
}

export function openSeatActions(
  clock: Clock,
  /** Returns whether the action changed the game, which then everyone has been shown. */
  act: (seat: SeatId, action: PlayerAction) => boolean,
  /** Shows the game to the page of this link alone. */
  answer: (link: PeerLink) => void,
): SeatActions {
  const mayAct = allowance(clock, ACTION_LIMIT);
  const lastActions = new WeakMap<PeerLink, ActionNumber>();
  const owedAnswers = new WeakSet<PeerLink>();

  /** One answer for all actions dropped meanwhile, so that the answers are no flood themselves. */
  function answerLater(link: PeerLink) {
    if (owedAnswers.has(link)) return;
    owedAnswers.add(link);
    clock.after(ACTION_LIMIT.milliseconds, () => {
      owedAnswers.delete(link);
      answer(link);
    });
  }

  /** The Player waits for an answer, also when there is no news for the others. */
  function take(link: PeerLink, seat: SeatId, number: ActionNumber, action: PlayerAction) {
    lastActions.set(link, number);
    if (!mayAct(seat)) {
      answerLater(link);
    } else if (!act(seat, action)) {
      answer(link);
    }
  }

  return { take, lastOn: (link) => lastActions.get(link) ?? 0 };
}
