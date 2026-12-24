// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TurnRelay } from "../connection/turnRelay";
import type { MeshTransport } from "../media/mesh";
import type { PresenceClaim, PresenceId, Roster } from "../media/presence";
import { RETRY_PAUSE_MS } from "../media/steadyLink";
import type { SeatId } from "../table/game";
import type { Occupants } from "../table/occupant";
import { allowance, type Limit } from "./allowance";
import type { Clock } from "./clock";
import type { GameStorage } from "./gameStorage";
import type { ModeratorMessage } from "./messages";
import { openSeatPresences } from "./seatPresences";

/** A page with a game connection and a Seat; the same object for as long as it has both. */
export interface SeatedPage {
  readonly seat: SeatId;
  readonly claim?: PresenceClaim;
  readonly send: (message: ModeratorMessage) => void;
}

/**
 * Knows from the pages of the Seats who takes part, tells them, and passes on the signals with
 * which the Presences connect directly.
 */
export interface RoomPresences {
  /** For the Moderator's own page. */
  readonly meshTransport: MeshTransport;
  /**
   * Takes all pages that are seated now. One that is new gets the Roster first and then the signals
   * held back for it.
   */
  readonly follow: (pages: readonly SeatedPage[]) => void;
  /**
   * True for one page of a Seat at most. False for one replaced by a later one, one whose claim is
   * refused because it belongs to another Seat, and an old connection of a page that has returned
   * before its loss was noticed.
   */
  readonly takesPart: (page: SeatedPage) => boolean;
  /** Names the sender, so that no Player can pose as someone else. */
  readonly passOn: (page: SeatedPage, to: PresenceId, signal: string) => void;
  /** For Seats that were deleted or given away; their pages get nothing more. */
  readonly end: (isGone: (seat: SeatId) => boolean) => void;
  readonly turnRelayChanged: () => void;
  readonly close: () => void;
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

export function openRoomPresences(
  moderator: PresenceId,
  storage: Pick<GameStorage, "presences" | "keepPresences">,
  clock: Clock,
  currentTurnRelay: () => TurnRelay | undefined,
  /** The game has to know the new person of a Seat before their page is followed. */
  currentOccupants: () => Occupants,
): RoomPresences {
  const presences = openSeatPresences(
    moderator, storage, clock, currentTurnRelay, currentOccupants,
  );
  let pages: readonly SeatedPage[] = [];
  const toldRosters = new WeakMap<SeatedPage, Roster>();
  let roster: Roster;
  const mayPassOn = allowance(clock, SIGNAL_LIMIT);
  /** For a page that will probably return, only the latest from each sender. */
  const heldSignals = new Map<string, DirectSignal>();
  let takeSignal: (from: PresenceId, signal: string) => void = () => {};

  /** Also for a page that has just got its Seat while the Roster stayed as it was. */
  function tellRoster() {
    for (const page of pages) {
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
    const page = latestPageOf(to);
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
   * Undefined for a page replaced by a later one, or one whose claim is refused because it belongs
   * to another Seat.
   */
  function presenceAt({ seat, claim }: SeatedPage): PresenceId | undefined {
    if (claim === undefined) return undefined;
    return presences.includesAt(claim.id, seat) ? claim.id : undefined;
  }

  function latestPageOf(id: PresenceId) {
    return pages.findLast((page) => presenceAt(page) === id);
  }

  function takesPart(page: SeatedPage) {
    const id = presenceAt(page);
    return id !== undefined && latestPageOf(id) === page;
  }

  function follow(next: readonly SeatedPage[]) {
    pages = next;
    const claims = pages.flatMap(({ seat, claim }) =>
      claim === undefined ? [] : [{ ...claim, seat }]);
    presences.follow(claims);
    tellRoster();
    sendHeldSignals();
  }

  function end(isGone: (seat: SeatId) => boolean) {
    pages = pages.filter(({ seat }) => !isGone(seat));
    presences.end(isGone);
  }

  function close() {
    pages = [];
    presences.close();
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
    follow,
    takesPart,
    passOn,
    end,
    turnRelayChanged: presences.turnRelayChanged,
    close,
  };
}
