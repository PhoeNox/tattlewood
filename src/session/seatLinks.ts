// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom, PeerLink } from "../connection/room";
import type { SeatId } from "../table/game";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import type { Clock } from "./clock";
import type { GameStorage, SeatProof } from "./gameStorage";
import { readPlayerMessage, writeMessage, type ModeratorMessage } from "./messages";
import { writable, type Readable } from "./readable";

export type ArrivalId = number;

/** A connected Player without a Seat. */
export interface Arrival {
  readonly id: ArrivalId;
  readonly playerName: string;
}

/** What the links need to know of the game. */
export interface SeatedGame {
  /** Undefined for a Seat that is gone. */
  readonly viewOf: (seat: SeatId) => PlayerView | undefined;
  readonly act: (seat: SeatId, action: PlayerAction) => void;
}

/** Knows which link belongs to which Seat, from the arrival of a Player to the farewell. */
export interface SeatLinks {
  readonly arrivals: Readable<readonly Arrival[]>;
  readonly connectedSeats: Readable<ReadonlySet<SeatId>>;
  /**
   * Gives the Seat to the arrival, dismisses whoever held it and returns the name of its new
   * Player, or undefined if the arrival is gone. The Player sees the table with the next showGame.
   */
  readonly admit: (arrival: ArrivalId, seat: SeatId) => string | undefined;
  /** Sends every seated Player their view, and dismisses those whose Seat is gone. */
  readonly showGame: () => void;
  /** Closes the Room for good and tells every connected Player, also one who connects later. */
  readonly sayFarewell: () => void;
  /** Closes the Room without a word, so that the Players try to return. */
  readonly close: () => void;
}

/** How long a Player gets to take the news of a closed Room before the link is cut. */
export const FAREWELL_LIMIT_MS = 5_000;

/** What a link is to the Moderator; a dismissed one gets nothing more. */
type Place =
  | { kind: "arriving"; arrival: ArrivalId }
  | { kind: "seated"; seat: SeatId }
  | { kind: "dismissed" };

export function openSeatLinks(
  room: HostedRoom,
  storage: Pick<GameStorage, "seatProofs" | "keepSeatProofs">,
  clock: Clock,
  game: SeatedGame,
): SeatLinks {
  let seatProofs = storage.seatProofs();
  const arrivals = writable<readonly Arrival[]>([]);
  const noSeats: ReadonlySet<SeatId> = new Set();
  const connectedSeats = writable(noSeats);
  const places = new Map<PeerLink, Place>();
  let waiting: readonly Arrival[] = [];
  let lastId = 0;
  /** A link may still open after the farewell, from a knock answered just before. */
  let isRoomClosed = false;

  function setWaiting(next: readonly Arrival[]) {
    waiting = next;
    arrivals.set(next);
  }

  function welcome(link: PeerLink) {
    if (isRoomClosed) {
      sayFarewellTo(link);
      return;
    }
    lastId += 1;
    places.set(link, { kind: "arriving", arrival: lastId });
    link.onMessage((text) => receive(link, text));
    void link.closed.then(() => forget(link));
  }

  function receive(link: PeerLink, text: string) {
    const place = places.get(link);
    const message = readPlayerMessage(text);
    if (message?.type === "act" && place?.kind === "seated") {
      game.act(place.seat, message.action);
      return;
    }
    if (place?.kind !== "arriving" || message?.type !== "hello") {
      return;
    }
    if (message.seatProof === undefined) {
      const arrival = { id: place.arrival, playerName: message.playerName };
      setWaiting([...waiting.filter((other) => other.id !== arrival.id), arrival]);
    } else {
      setWaiting(waiting.filter((other) => other.id !== place.arrival));
      returnToSeat(link, message.seatProof);
    }
  }

  function returnToSeat(link: PeerLink, proof: SeatProof) {
    const seat = Object.keys(seatProofs).find((other) => seatProofs[other] === proof);
    if (seat === undefined) {
      dismiss(link);
      return;
    }
    places.set(link, { kind: "seated", seat });
    showGameTo(link, seat);
    showConnectedSeats();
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
    const distinctSeats = new Set(seats);
    connectedSeats.set(distinctSeats);
  }

  function showGame() {
    for (const [link, place] of places) {
      if (place.kind === "seated") {
        showGameTo(link, place.seat);
      }
    }
    showConnectedSeats();
  }

  function showGameTo(link: PeerLink, seat: SeatId) {
    const view = game.viewOf(seat);
    if (view === undefined) {
      dismiss(link);
      return;
    }
    send(link, { type: "view", view });
  }

  function dismiss(link: PeerLink) {
    places.set(link, { kind: "dismissed" });
    send(link, { type: "seatDeleted" });
  }

  function send(link: PeerLink, message: ModeratorMessage) {
    const text = writeMessage(message);
    link.send(text);
  }

  function admit(arrivalId: ArrivalId, seat: SeatId) {
    const arrival = waiting.find((other) => other.id === arrivalId);
    const link = [...places.keys()].find((other) => {
      const place = places.get(other);
      return place?.kind === "arriving" && place.arrival === arrivalId;
    });
    if (arrival === undefined || link === undefined) {
      return undefined;
    }
    dismissHoldersOf(seat);
    const proof = crypto.randomUUID();
    seatProofs = { ...seatProofs, [seat]: proof };
    storage.keepSeatProofs(seatProofs);
    places.set(link, { kind: "seated", seat });
    setWaiting(waiting.filter((other) => other !== arrival));
    send(link, { type: "seatProof", proof });
    return arrival.playerName;
  }

  function dismissHoldersOf(seat: SeatId) {
    for (const [link, place] of places) {
      if (place.kind === "seated" && place.seat === seat) {
        dismiss(link);
      }
    }
  }

  function sayFarewell() {
    isRoomClosed = true;
    room.close();
    places.forEach((_, link) => sayFarewellTo(link));
    places.clear();
    setWaiting([]);
    showConnectedSeats();
  }

  /** Closing at once could drop the news, which the Player closes the link on. */
  function sayFarewellTo(link: PeerLink) {
    send(link, { type: "roomClosed" });
    const cancel = clock.after(FAREWELL_LIMIT_MS, link.close);
    void link.closed.then(cancel);
  }

  function close() {
    room.close();
    places.forEach((_, link) => link.close());
  }

  room.onArrival(welcome);

  return { arrivals, connectedSeats, admit, showGame, sayFarewell, close };
}
