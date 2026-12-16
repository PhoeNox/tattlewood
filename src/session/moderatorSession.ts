// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom, PeerLink } from "../connection/room";
import { readPlayerMessage } from "./messages";
import { writable, type Readable } from "./readable";

export type ArrivalId = number;

/** A connected Player without a Seat. */
export interface Arrival {
  readonly id: ArrivalId;
  readonly playerName: string;
}

export interface ModeratorSession {
  readonly invitation: string;
  readonly arrivals: Readable<readonly Arrival[]>;
  readonly close: () => void;
}

export function openModeratorSession(room: HostedRoom): ModeratorSession {
  const arrivals = writable<readonly Arrival[]>([]);
  const links = new Map<ArrivalId, PeerLink>();
  let lastId = 0;

  function receive(id: ArrivalId, text: string) {
    const message = readPlayerMessage(text);
    if (message === undefined) {
      return;
    }
    const arrival = { id, playerName: message.playerName };
    arrivals.update((waiting) => [...waiting.filter((other) => other.id !== id), arrival]);
  }

  function forget(id: ArrivalId) {
    links.delete(id);
    arrivals.update((waiting) => waiting.filter((arrival) => arrival.id !== id));
  }

  room.onArrival((link) => {
    lastId += 1;
    const id = lastId;
    links.set(id, link);
    link.onMessage((text) => receive(id, text));
    void link.closed.then(() => forget(id));
  });

  return {
    invitation: room.invitation,
    arrivals,
    close: () => {
      room.close();
      links.forEach((link) => link.close());
    },
  };
}
