// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PresenceId } from "../media/presence";
import { RETRY_PAUSE_MS } from "../media/steadyLink";
import { allowance, type Limit } from "../shared/allowance";
import type { Clock } from "../shared/clock";
import type { SeatId } from "../table/game";
import type { SeatedPage } from "./seatedPages";
import type { SeatPresences } from "./seatPresences";

/** What one Presence tells another one to connect with it directly. */
interface DirectSignal {
  readonly to: PresenceId;
  readonly from: PresenceId;
  readonly signal: string;
}

/** Passes on the signals with which the Presences connect directly. */
export interface DirectSignals {
  /** For a page of this Seat, whose signals are limited. */
  readonly passOn: (seat: SeatId, directSignal: DirectSignal) => void;
  /** Holds the signal back for a page that will probably return. */
  readonly send: (directSignal: DirectSignal) => void;
  /** Sends those held back to the pages that have returned. */
  readonly sendHeld: () => void;
  readonly onSignalToModerator: (listener: (from: PresenceId, signal: string) => void) => void;
}

/**
 * How many signals a Seat may pass on to the same Presence, so that it cannot fill the send queue
 * of that game link. An honest page sends one for each attempt to connect, once per pause between
 * attempts at most.
 */
export const SIGNAL_LIMIT: Limit = { uses: 5, milliseconds: RETRY_PAUSE_MS };

export function openDirectSignals(
  moderator: PresenceId,
  clock: Clock,
  presences: Pick<SeatPresences, "includes">,
  pageOf: (id: PresenceId) => SeatedPage | undefined,
): DirectSignals {
  const mayPassOn = allowance(clock, SIGNAL_LIMIT);
  /** Only the latest from each sender to each receiver. */
  const heldSignals = new Map<string, DirectSignal>();
  let takeSignal: (from: PresenceId, signal: string) => void = () => {};

  function passOn(seat: SeatId, directSignal: DirectSignal) {
    const { to, from, signal } = directSignal;
    if (!presences.includes(to)) return;
    const seatAndReceiver = JSON.stringify([seat, to]);
    if (!mayPassOn(seatAndReceiver)) return;
    if (to === moderator) {
      takeSignal(from, signal);
    } else {
      send(directSignal);
    }
  }

  function send(directSignal: DirectSignal) {
    const { to, from, signal } = directSignal;
    const page = pageOf(to);
    if (page !== undefined) {
      page.send({ type: "signal", from, signal });
    } else if (presences.includes(to)) {
      const pair = JSON.stringify([from, to]);
      heldSignals.set(pair, directSignal);
    }
  }

  function sendHeld() {
    const signals = [...heldSignals.values()];
    heldSignals.clear();
    signals.filter(({ from }) => presences.includes(from)).forEach(send);
  }

  return {
    passOn,
    send,
    sendHeld,
    onSignalToModerator: (listener) => {
      takeSignal = listener;
    },
  };
}
