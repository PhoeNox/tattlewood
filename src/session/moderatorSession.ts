// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom, PeerLink } from "../connection/room";
import { emptyGame, type Game, type SeatId } from "../table/game";
import { applyModeratorAction, type ModeratorAction } from "../table/moderatorAction";
import { viewFor } from "../table/playerView";
import { seatPlayer } from "../table/seats";
import { readPlayerMessage, writeMessage, type ModeratorMessage } from "./messages";
import { writable, type Readable } from "./readable";

export type ArrivalId = number;

/** A connected Player without a Seat. */
export interface Arrival {
  readonly id: ArrivalId;
  readonly playerName: string;
}

export interface ModeratorSession {
  readonly invitation: string;
  readonly game: Readable<Game>;
  readonly arrivals: Readable<readonly Arrival[]>;
  readonly connectedSeats: Readable<ReadonlySet<SeatId>>;
  readonly admit: (arrival: ArrivalId) => void;
  readonly act: (action: ModeratorAction) => void;
  readonly close: () => void;
}

/** What a link is to the Moderator; a link whose Seat was deleted gets nothing more. */
type Place =
  | { kind: "arriving"; arrival: ArrivalId }
  | { kind: "seated"; seat: SeatId }
  | { kind: "seatDeleted" };

export function openModeratorSession(room: HostedRoom): ModeratorSession {
  const game = writable<Game>(emptyGame);
  const arrivals = writable<readonly Arrival[]>([]);
  const connectedSeats = writable<ReadonlySet<SeatId>>(new Set());
  const places = new Map<PeerLink, Place>();
  let current = emptyGame;
  let waiting: readonly Arrival[] = [];
  let lastId = 0;

  function setWaiting(next: readonly Arrival[]) {
    waiting = next;
    arrivals.set(next);
  }

  function receive(link: PeerLink, text: string) {
    const place = places.get(link);
    const message = readPlayerMessage(text);
    if (place?.kind !== "arriving" || message === undefined) {
      return;
    }
    const arrival = { id: place.arrival, playerName: message.playerName };
    setWaiting([...waiting.filter((other) => other.id !== arrival.id), arrival]);
  }

  function forget(link: PeerLink) {
    const place = places.get(link);
    places.delete(link);
    if (place?.kind === "arriving") {
      setWaiting(waiting.filter((arrival) => arrival.id !== place.arrival));
    }
    showConnectedSeats();
  }

  function showConnectedSeats() {
    const seats = [...places.values()].flatMap((place) =>
      place.kind === "seated" ? [place.seat] : [],
    );
    connectedSeats.set(new Set(seats));
  }

  function change(next: Game) {
    current = next;
    game.set(next);
    for (const [link, place] of places) {
      if (place.kind === "seated") {
        tell(link, place.seat);
      }
    }
    showConnectedSeats();
  }

  function tell(link: PeerLink, seat: SeatId) {
    let message: ModeratorMessage;
    if (current.seats.some((other) => other.id === seat)) {
      const view = viewFor(current, seat);
      message = { type: "view", view };
    } else {
      places.set(link, { kind: "seatDeleted" });
      message = { type: "seatDeleted" };
    }
    const text = writeMessage(message);
    link.send(text);
  }

  function admit(arrivalId: ArrivalId) {
    const arrival = waiting.find((other) => other.id === arrivalId);
    const link = [...places.keys()].find((other) => {
      const place = places.get(other);
      return place?.kind === "arriving" && place.arrival === arrivalId;
    });
    if (arrival === undefined || link === undefined) {
      return;
    }
    const seat = { id: crypto.randomUUID(), playerName: arrival.playerName };
    places.set(link, { kind: "seated", seat: seat.id });
    setWaiting(waiting.filter((other) => other !== arrival));
    const next = seatPlayer(current, seat);
    change(next);
  }

  room.onArrival((link) => {
    lastId += 1;
    places.set(link, { kind: "arriving", arrival: lastId });
    link.onMessage((text) => receive(link, text));
    void link.closed.then(() => forget(link));
  });

  return {
    invitation: room.invitation,
    game,
    arrivals,
    connectedSeats,
    admit,
    act: (action) => {
      const next = applyModeratorAction(current, action);
      change(next);
    },
    close: () => {
      room.close();
      places.forEach((_, link) => link.close());
    },
  };
}
