// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { LinkRole } from "./mediaLink";
import type { SeatId } from "../table/game";
import type { Presence, PresenceId, Roster } from "./presence";

export interface RosterChanges {
  readonly open: readonly { readonly to: Presence; readonly role: LinkRole }[];
  readonly close: readonly PresenceId[];
}

/**
 * A Roster without the own Presence leaves nobody to be connected with. A Presence that is now at
 * another Seat is closed and opened anew, because it is someone else than before.
 */
export function rosterChanges(
  self: PresenceId, roster: Roster, linked: readonly Presence[],
): RosterChanges {
  const others = takesPart(self, roster) ? roster.presences.filter(({ id }) => id !== self) : [];
  const open = others
    .filter((other) => !linked.some((before) => isSame(before, other)))
    .map((to) => ({ to, role: roleTowards(self, to.id) }));
  const close = linked
    .filter((before) => !others.some((other) => isSame(before, other)))
    .map(({ id }) => id);
  return { open, close };
}

export function takesPart(self: PresenceId, roster: Roster): boolean {
  return roster.presences.some(({ id }) => id === self);
}

/** Another page of the own Seat takes part, so that this one does so after it is closed. */
export function isReplaced(self: PresenceId, seat: SeatId | undefined, roster: Roster): boolean {
  const isOther = ({ id, seat: other }: Presence) => id !== self && seat !== undefined && other === seat;
  return !takesPart(self, roster) && roster.presences.some(isOther);
}

function isSame(one: Presence, other: Presence): boolean {
  return one.id === other.id && one.seat === other.seat;
}

/** Both sides come to the same result, so that they never offer at once. */
function roleTowards(self: PresenceId, other: PresenceId): LinkRole {
  return self < other ? "offering" : "answering";
}
