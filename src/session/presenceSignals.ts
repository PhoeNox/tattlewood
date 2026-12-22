// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { MeshTransport } from "../media/mesh";
import type { PresenceClaim, PresenceId, Roster } from "../media/presence";
import { RETRY_PAUSE_MS } from "../media/steadyLink";
import type { SeatId } from "../table/game";
import { allowance, type Limit } from "./allowance";
import type { Clock } from "./clock";
import type { ModeratorMessage } from "./messages";
import type { SeatPresences } from "./seatPresences";

/** A page with a game connection and a Seat; the same object for as long as it has both. */
export interface SeatedPage {
  readonly seat: SeatId;
  readonly claim?: PresenceClaim;
  readonly send: (message: ModeratorMessage) => void;
}

/**
 * Tells the pages of the Seats who takes part, and passes on the signals with which the Presences
 * connect directly.
 */
export interface PresenceSignals {
  /** For the Moderator's own page. */
  readonly meshTransport: MeshTransport;
  /** Names the sender, so that no Player can pose as someone else. */
  readonly passOn: (page: SeatedPage, to: PresenceId, signal: string) => void;
  /**
   * To be called whenever the seated pages have changed and the Presences have followed them. A
   * page that is new gets the Roster first and then the signals held back for it.
   */
  readonly followPages: () => void;
}

/**
 * How many signals a Seat may pass on to the same Presence, so that it cannot fill the send queue
 * of that game link. An honest page sends one for each attempt to connect, once per pause between
 * attempts at most.
 */
export const SIGNAL_LIMIT: Limit = { uses: 5, milliseconds: RETRY_PAUSE_MS };

/** What one Presence tells another one to connect with it directly. */
interface DirectSignal {
  readonly to: PresenceId;
  readonly from: PresenceId;
  readonly signal: string;
}

export function openPresenceSignals(
  moderator: PresenceId,
  presences: Pick<SeatPresences, "roster" | "includes" | "includesAt">,
  clock: Clock,
  seatedPages: () => readonly SeatedPage[],
): PresenceSignals {
  const toldRosters = new WeakMap<SeatedPage, Roster>();
  let roster: Roster;
  const mayPassOn = allowance(clock, SIGNAL_LIMIT);
  /** For a page that will probably return, only the latest from each sender. */
  const heldSignals = new Map<string, DirectSignal>();
  let takeSignal: (from: PresenceId, signal: string) => void = () => {};

  /** Also for a page that has just got its Seat while the Roster stayed as it was. */
  function tellRoster() {
    for (const page of seatedPages()) {
      if (toldRosters.get(page) !== roster) {
        toldRosters.set(page, roster);
        page.send({ type: "roster", roster });
      }
    }
  }

  function passOn(page: SeatedPage, to: PresenceId, signal: string) {
    const from = presenceAt(page);
    if (from === undefined || !presences.includes(to)) return;
    const seatAndReceiver = JSON.stringify([page.seat, to]);
    if (!mayPassOn(seatAndReceiver)) return;
    if (to === moderator) {
      takeSignal(from, signal);
    } else {
      sendSignal({ to, from, signal });
    }
  }

  function sendSignal(directSignal: DirectSignal) {
    const { to, from, signal } = directSignal;
    const page = seatedPages().findLast((other) => presenceAt(other) === to);
    if (page !== undefined) {
      page.send({ type: "signal", from, signal });
    } else if (presences.includes(to)) {
      const pair = JSON.stringify([from, to]);
      heldSignals.set(pair, directSignal);
    }
  }

  function sendHeldSignals() {
    const signals = [...heldSignals.values()];
    heldSignals.clear();
    signals.filter(({ from }) => presences.includes(from)).forEach(sendSignal);
  }

  /**
   * Undefined for a page that does not take part: one replaced by a later one, or one whose claim
   * is refused because it belongs to another Seat.
   */
  function presenceAt({ seat, claim }: SeatedPage): PresenceId | undefined {
    if (claim === undefined) return undefined;
    return presences.includesAt(claim.id, seat) ? claim.id : undefined;
  }

  presences.roster.subscribe((next) => {
    roster = next;
    tellRoster();
  });

  return {
    meshTransport: {
      roster: presences.roster,
      sendSignal: (to, signal) => sendSignal({ to, from: moderator, signal }),
      onSignal: (listener) => {
        takeSignal = listener;
      },
    },
    passOn,
    followPages: () => {
      tellRoster();
      sendHeldSignals();
    },
  };
}
