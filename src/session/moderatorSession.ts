// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom, PeerLink } from "../connection/room";
import { emptyGame, emptySeat, type Game, type SeatId } from "../table/game";
import { applyModeratorAction, type ModeratorAction } from "../table/moderatorAction";
import { currentNomination } from "../table/nomination";
import { applyPlayerAction } from "../table/playerAction";
import { viewFor } from "../table/playerView";
import { movePointer, type Pointer } from "../table/pointer";
import type { Random } from "../table/random";
import { giveSeat, seatPlayer } from "../table/seats";
import type { GameStorage, SeatProof, SeatProofs } from "./gameStorage";
import { readPlayerMessage, writeMessage, type ModeratorMessage } from "./messages";
import { writable, type Readable } from "./readable";

export type ArrivalId = number;

/** A connected Player without a Seat. */
export interface Arrival {
  readonly id: ArrivalId;
  readonly playerName: string;
}

/** Calls back once after the given milliseconds; the returned function cancels it. */
export interface Clock {
  readonly after: (milliseconds: number, callback: () => void) => () => void;
}

export const systemClock: Clock = {
  after: (milliseconds, callback) => {
    const timer = setTimeout(callback, milliseconds);
    return () => clearTimeout(timer);
  },
};

export type { Random } from "../table/random";

export interface ModeratorSession {
  readonly invitation: string;
  readonly game: Readable<Game>;
  readonly arrivals: Readable<readonly Arrival[]>;
  readonly connectedSeats: Readable<ReadonlySet<SeatId>>;
  /** Gives the arrival a new Seat, or the whole Seat of someone else. */
  readonly admit: (arrival: ArrivalId, seat?: SeatId) => void;
  readonly act: (action: ModeratorAction) => void;
  /** Closes the Room for good: every connected Player is told, and the browser forgets it. */
  readonly leave: () => void;
  readonly close: () => void;
}

/** How long a Player gets to take the news of a closed Room before the link is cut. */
export const FAREWELL_LIMIT_MS = 5_000;

/** What a link is to the Moderator; a link whose Seat was deleted gets nothing more. */
type Place =
  | { kind: "arriving"; arrival: ArrivalId }
  | { kind: "seated"; seat: SeatId }
  | { kind: "seatDeleted" };

export function openModeratorSession(
  room: HostedRoom,
  storage: GameStorage,
  clock: Clock,
  random: Random,
): ModeratorSession {
  let current: Game = { ...emptyGame, ...storage.game() };
  let seatProofs = storage.seatProofs();
  const game = writable<Game>(current);
  const arrivals = writable<readonly Arrival[]>([]);
  const connectedSeats = writable<ReadonlySet<SeatId>>(new Set());
  const places = new Map<PeerLink, Place>();
  let waiting: readonly Arrival[] = [];
  let lastId = 0;
  /** A link may still open after leaving, from a knock answered just before. */
  let hasLeft = false;
  let pointerStep: { pointer: Pointer; cancel: () => void } | undefined;

  function setWaiting(next: readonly Arrival[]) {
    waiting = next;
    arrivals.set(next);
  }

  function receive(link: PeerLink, text: string) {
    const place = places.get(link);
    const message = readPlayerMessage(text);
    if (message?.type === "act" && place?.kind === "seated") {
      const next = applyPlayerAction(current, place.seat, message.action);
      change(next);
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
    tell(link, seat);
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
    connectedSeats.set(new Set(seats));
  }

  function change(next: Game) {
    current = next;
    storage.keepGame(next);
    game.set(next);
    for (const [link, place] of places) {
      if (place.kind === "seated") {
        tell(link, place.seat);
      }
    }
    showConnectedSeats();
    followPointer();
  }

  /** Each Seat the pointer reaches gets the full pace, also after a reload. */
  function followPointer() {
    const nomination = currentNomination(current);
    const pointer = nomination?.state === "voting" ? nomination.pointer : undefined;
    if (pointerStep?.pointer === pointer) return;
    pointerStep?.cancel();
    pointerStep = pointer && {
      pointer,
      cancel: clock.after(pointer.pace, () => change(movePointer(current))),
    };
  }

  function tell(link: PeerLink, seat: SeatId) {
    if (!current.seats.some((other) => other.id === seat)) {
      dismiss(link);
      return;
    }
    const view = viewFor(current, seat);
    send(link, { type: "view", view });
  }

  function dismiss(link: PeerLink) {
    places.set(link, { kind: "seatDeleted" });
    send(link, { type: "seatDeleted" });
  }

  function send(link: PeerLink, message: ModeratorMessage) {
    const text = writeMessage(message);
    link.send(text);
  }

  function admit(arrivalId: ArrivalId, seat?: SeatId) {
    const arrival = waiting.find((other) => other.id === arrivalId);
    const link = [...places.keys()].find((other) => {
      const place = places.get(other);
      return place?.kind === "arriving" && place.arrival === arrivalId;
    });
    const seatExists = seat === undefined || current.seats.some((other) => other.id === seat);
    if (arrival === undefined || link === undefined || !seatExists) {
      return;
    }
    const seatId = seat ?? crypto.randomUUID();
    const next = seat === undefined
      ? seatPlayer(current, emptySeat(seatId, arrival.playerName))
      : giveSeat(current, seat, arrival.playerName);
    dismissHoldersOf(seatId);
    const proof = crypto.randomUUID();
    keepSeatProofs({ ...seatProofs, [seatId]: proof });
    places.set(link, { kind: "seated", seat: seatId });
    setWaiting(waiting.filter((other) => other !== arrival));
    send(link, { type: "seatProof", proof });
    change(next);
  }

  function dismissHoldersOf(seat: SeatId) {
    for (const [link, place] of places) {
      if (place.kind === "seated" && place.seat === seat) {
        dismiss(link);
      }
    }
  }

  function keepSeatProofs(next: SeatProofs) {
    seatProofs = next;
    storage.keepSeatProofs(next);
  }

  function leave() {
    hasLeft = true;
    pointerStep?.cancel();
    storage.forgetRoom();
    room.close();
    places.forEach((_, link) => sayFarewell(link));
    places.clear();
    setWaiting([]);
    showConnectedSeats();
  }

  function sayFarewell(link: PeerLink) {
    send(link, { type: "roomClosed" });
    void closeAfterFarewell(link);
  }

  /** Closing at once could drop the news, which the Player closes the link on. */
  async function closeAfterFarewell(link: PeerLink) {
    const limit = new Promise((resolve) => setTimeout(resolve, FAREWELL_LIMIT_MS));
    await Promise.race([link.closed, limit]);
    link.close();
  }

  followPointer();

  room.onArrival((link) => {
    if (hasLeft) {
      sayFarewell(link);
      return;
    }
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
      const next = applyModeratorAction(current, action, random);
      change(next);
    },
    leave,
    close: () => {
      pointerStep?.cancel();
      room.close();
      places.forEach((_, link) => link.close());
    },
  };
}
