// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { allowance, type Limit } from "../session/allowance";
import type { Clock } from "../session/clock";
import { writable, type Readable } from "../session/readable";
import type { LinkRole, LinkState, MediaAdapters } from "./mediaLink";
import type { Presence, PresenceId, Roster } from "./presence";
import { rosterChanges } from "./rosterChanges";
import { openSteadyLink, type SteadyLink } from "./steadyLink";

/** What this page has of another Presence. */
export interface OtherMedia {
  readonly presence: Presence;
  readonly connection: LinkState;
}

/** Connects this page directly with everyone else who takes part in Cameras and voices. */
export interface MediaMesh {
  readonly others: Readable<readonly OtherMedia[]>;
}

/** What the mesh needs of the session, in the Moderator's browser as in that of a Player. */
export interface MeshTable {
  readonly roster: Readable<Roster>;
  readonly sendSignal: (to: PresenceId, signal: string) => void;
  readonly onSignal: (listener: (from: PresenceId, signal: string) => void) => void;
}

/**
 * How often one Presence may have this page answer it. An honest one offers every 10 s at most, and
 * each answer opens a connection, of which a browser has only so many.
 */
export const ANSWER_LIMIT: Limit = { uses: 3, milliseconds: 10_000 };

interface Neighbour {
  readonly link: SteadyLink;
  media: OtherMedia;
}

export function openMediaMesh(
  self: PresenceId, table: MeshTable, media: MediaAdapters, clock: Clock,
): MediaMesh & { readonly close: () => void } {
  const others = writable<readonly OtherMedia[]>([]);
  const neighbours = new Map<PresenceId, Neighbour>();
  const mayAnswer = allowance(clock, ANSWER_LIMIT);
  let turnRelay: Roster["turnRelay"];
  let lastAttempt = 0;

  function follow(roster: Roster) {
    turnRelay = roster.turnRelay;
    const linked = [...neighbours.values()].map((neighbour) => neighbour.media.presence);
    const { open, close } = rosterChanges(self, roster, linked);
    close.forEach(leave);
    open.forEach(({ to, role }) => meet(to, role));
    show();
  }

  function meet(presence: Presence, role: LinkRole) {
    const link = openSteadyLink({
      role,
      send: (signal) => table.sendSignal(presence.id, signal),
      connect: (signals) => media.connect(role, signals, turnRelay),
      mayAnswer: () => mayAnswer(presence.id),
      nextAttempt: () => (lastAttempt += 1),
      clock,
    });
    const neighbour: Neighbour = { link, media: { presence, connection: "connecting" } };
    neighbours.set(presence.id, neighbour);
    link.state.subscribe((connection) => {
      neighbour.media = { presence, connection };
      show();
    });
  }

  function leave(id: PresenceId) {
    neighbours.get(id)?.link.close();
    neighbours.delete(id);
  }

  function show() {
    const shown = [...neighbours.values()].map((neighbour) => neighbour.media);
    others.set(shown);
  }

  table.onSignal((from, signal) => neighbours.get(from)?.link.receive(signal));
  const stopFollowing = table.roster.subscribe(follow);

  return {
    others,
    close: () => {
      stopFollowing();
      [...neighbours.keys()].forEach(leave);
      show();
    },
  };
}
