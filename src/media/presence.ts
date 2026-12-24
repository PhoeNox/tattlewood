// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TurnRelay } from "../connection/turnRelay";
import type { Occupant } from "../table/occupant";
import { theModerator, type PersonId } from "../table/person";

/** Random, made once for each page that is opened. */
export type PresenceId = string;

/** What a page says about itself; among several of one Seat the one opened last takes part. */
export interface PresenceClaim {
  readonly id: PresenceId;
  /** Milliseconds since 1970. */
  readonly openedAt: number;
}

/**
 * Names the Occupant, so that a page can tell whether it knows of this person already. The
 * Moderator is none.
 */
export interface Presence extends Partial<Occupant> {
  readonly id: PresenceId;
}

/** The Presence of a person can change, by a reload for example, and the person stays the same. */
export function personOf({ seat }: Presence): PersonId {
  return seat ?? theModerator;
}

export function isSamePresence(presence: Presence, other: Presence): boolean {
  return presence.id === other.id && presence.seat === other.seat;
}

/** Everyone who takes part, as the Moderator's browser tells the Players with a Seat. */
export interface Roster {
  readonly presences: readonly Presence[];
  readonly turnRelay?: TurnRelay;
}
