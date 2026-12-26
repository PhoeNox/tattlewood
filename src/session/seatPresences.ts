// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { TurnRelay } from "../connection/turnRelay";
import {
  isSamePresence, type Presence, type PresenceClaim, type PresenceId, type Roster,
} from "../media/presence";
import type { Clock } from "../shared/clock";
import { writable, type Readable } from "../shared/readable";
import type { SeatId } from "../table/game";
import type { Occupants } from "../table/occupant";
import type { GameStorage } from "./gameStorage";

/** The page a Seat takes part with in Cameras and voices. */
interface SeatPresence extends PresenceClaim {
  readonly seat: SeatId;
}

/** What the Moderator's browser keeps about who takes part. */
export interface KeptPresences {
  readonly current: readonly SeatPresence[];
  /** Every page so far with the Seat it belongs to, those of the Moderator without one. */
  readonly known: readonly Presence[];
}

/** Decides which page takes part for each Seat. */
export interface SeatPresences {
  readonly roster: Readable<Roster>;
  /** Whether this page takes part, be it the Moderator's or that of a Seat. */
  readonly includes: (id: PresenceId) => boolean;
  /** Whether it takes part for this Seat. */
  readonly includesAt: (id: PresenceId, seat: SeatId) => boolean;
  /** Takes the claims of all pages that now have a game connection and a Seat. */
  readonly follow: (pages: readonly SeatPresence[]) => void;
  /** For Seats that were deleted or given away. */
  readonly end: (isGone: (seat: SeatId) => boolean) => void;
  readonly close: () => void;
}

/** How long a page takes part without a game connection; a returning one normally needs less. */
export const ABSENCE_LIMIT_MS = 30_000;

export function openSeatPresences(
  moderator: PresenceId,
  storage: Pick<GameStorage, "presences" | "keepPresences">,
  clock: Clock,
  turnRelaySetting: Readable<TurnRelay | undefined>,
  currentOccupants: () => Occupants,
): SeatPresences {
  const kept = storage.presences();
  let presences = kept.current;
  /** Nobody can take part as someone who sits, or sat, elsewhere. */
  const seatOf = new Map(kept.known.map(({ id, seat }) => [id, seat]));
  seatOf.set(moderator, undefined);
  let pages: readonly SeatPresence[] = [];
  const absences = new Map<PresenceId, () => void>();
  /** Set once no page was connected for so long that the Moderator's page need not try any more. */
  let isDeserted = false;
  let cancelDesertion: (() => void) | undefined;
  let isOpen = true;
  const roster = writable(rosterNow());

  function rosterNow(): Roster {
    const occupants = currentOccupants();
    const seated = named().map(({ id, seat }) => ({ id, seat, handOvers: occupants[seat] }));
    return { presences: [{ id: moderator }, ...seated], turnRelay: get(turnRelaySetting) };
  }

  /** Only the Moderator's own page reads the Roster while it leaves the Seats out. */
  function named() {
    return isDeserted ? [] : presences;
  }

  /** Those still there and the pages now connected compete for each Seat. */
  function settle(remaining: readonly SeatPresence[]) {
    if (!isOpen) return;
    const accepted = pages.filter(belongsToItsSeat);
    const before = named();
    presences = latestOfEachSeat([...remaining, ...accepted]);
    timeDesertion();
    timeAbsences(accepted);
    keep();
    if (!areSamePresences(named(), before)) {
      tellRoster();
    }
  }

  /** A page belongs to the Seat it first takes part for, until that Seat gets another Player. */
  function belongsToItsSeat({ id, seat }: SeatPresence) {
    if (!seatOf.has(id)) {
      seatOf.set(id, seat);
    }
    return seatOf.get(id) === seat;
  }

  function keep() {
    const known = [...seatOf].map(([id, seat]) => ({ id, seat }));
    storage.keepPresences({ current: presences, known });
  }

  function tellRoster() {
    const next = rosterNow();
    roster.set(next);
  }

  /** Whoever returns first finds all Presences as they were. */
  function timeDesertion() {
    if (pages.length > 0) {
      cancelDesertion?.();
      cancelDesertion = undefined;
      isDeserted = false;
      return;
    }
    cancelDesertion ??= clock.after(ABSENCE_LIMIT_MS, () => {
      isDeserted = true;
      tellRoster();
    });
  }

  /** While nobody is connected, the Moderator's own network may be down, so nobody is given up. */
  function timeAbsences(connected: readonly SeatPresence[]) {
    const absent = pages.length === 0
      ? []
      : presences.map(({ id }) => id).filter((id) => !connected.some((page) => page.id === id));
    for (const [id, cancel] of absences) {
      if (!absent.includes(id)) {
        cancel();
        absences.delete(id);
      }
    }
    absent.filter((id) => !absences.has(id)).forEach((id) => {
      const cancel = clock.after(ABSENCE_LIMIT_MS, () => giveUp(id));
      absences.set(id, cancel);
    });
  }

  /** An older page of the same Seat that is still open takes part again. */
  function giveUp(id: PresenceId) {
    const remaining = presences.filter((presence) => presence.id !== id);
    settle(remaining);
  }

  function follow(next: readonly SeatPresence[]) {
    pages = next;
    settle(presences);
  }

  function end(isGone: (seat: SeatId) => boolean) {
    const seats = new Set([...seatOf.values()].filter((seat) => seat !== undefined));
    const gone = [...seats].filter(isGone);
    if (gone.length === 0) return;
    for (const [id, seat] of seatOf) {
      if (seat !== undefined && gone.includes(seat)) {
        seatOf.delete(id);
      }
    }
    pages = pages.filter(({ seat }) => !gone.includes(seat));
    const remaining = presences.filter(({ seat }) => !gone.includes(seat));
    settle(remaining);
  }

  /** What is stored stays as it is, for the next time the Room is opened. */
  function close() {
    isOpen = false;
    stopFollowingSetting();
    cancelDesertion?.();
    absences.forEach((cancel) => cancel());
  }

  timeDesertion();
  const stopFollowingSetting = turnRelaySetting.subscribe(tellRoster);

  return {
    roster,
    includes: (id) => id === moderator || presences.some((presence) => presence.id === id),
    includesAt: (id, seat) => {
      const presence = { id, seat };
      return presences.some((other) => isSamePresence(other, presence));
    },
    follow,
    end,
    close,
  };
}

function areSamePresences(presences: readonly Presence[], others: readonly Presence[]): boolean {
  return presences.length === others.length
    && presences.every((presence, index) => isSamePresence(presence, others[index]));
}

/** The last one listed counts if two were opened at the same time. */
function latestOfEachSeat(pages: readonly SeatPresence[]): SeatPresence[] {
  const latest = new Map<SeatId, SeatPresence>();
  for (const page of pages) {
    const other = latest.get(page.seat);
    if (other === undefined || page.openedAt >= other.openedAt) {
      latest.set(page.seat, page);
    }
  }
  return [...latest.values()];
}
