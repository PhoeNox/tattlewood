// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Chats } from "../chat/chats";
import type { Clock } from "../shared/clock";
import type { PlayerMessage } from "./messages";

/**
 * Brings the copies that are due from a Player's page to the Moderator's browser, one batch after
 * the other.
 */
export interface CopyDelivery {
  /**
   * Sends all that are due in one batch, which counts as one against the limit of copies, however
   * long the Moderator was away. Does nothing while an earlier batch awaits their word.
   */
  readonly send: () => void;
  /** Once the batch was taken, or its link is lost. */
  readonly stopAwaiting: () => void;
}

/** The Moderator's browser gives no answer to a batch that is over its limit. */
const RETRY_MS = 10_000;

export function openCopyDelivery(
  clock: Clock,
  say: (message: PlayerMessage) => void,
  /** Undefined while this page is not the one to send them, or the Moderator is offline. */
  chatsToSend: () => Chats | undefined,
): CopyDelivery {
  let cancelRetry: (() => void) | undefined;

  function send() {
    const chats = chatsToSend();
    if (chats === undefined || cancelRetry !== undefined) return;
    const due = chats.messages.filter(({ copyDue }) => copyDue);
    if (due.length === 0) return;
    const { gameNumber, handOvers } = chats;
    const now = clock.now();
    const messages = due.map(({ id, to, text, phase, confirmedAt }) => {
      // the clock may have been set back since
      const age = Math.max(0, now - confirmedAt!);
      return { id, to, handOvers: handOvers[to], text, phase, age };
    });
    say({ type: "chatCopies", gameNumber, messages });
    cancelRetry = clock.after(RETRY_MS, () => {
      cancelRetry = undefined;
      send();
    });
  }

  function stopAwaiting() {
    cancelRetry?.();
    cancelRetry = undefined;
  }

  return { send, stopAwaiting };
}
