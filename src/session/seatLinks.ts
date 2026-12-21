// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom, PeerLink } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import type { MeshTable } from "../media/mesh";
import type { PresenceClaim, PresenceId, Roster } from "../media/presence";
import { RETRY_PAUSE_MS } from "../media/steadyLink";
import type { SeatId } from "../table/game";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import { allowance, type Limit } from "./allowance";
import type { Clock } from "./clock";
import type { GameStorage, SeatProof } from "./gameStorage";
import { readPlayerMessage, writeMessage, type ModeratorMessage } from "./messages";
import { writable, type Readable } from "./readable";
import { openSeatPresences } from "./seatPresences";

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
   * What the Moderator's own page needs to take part in Cameras and voices, except what the game
   * decides: the Moderator's session adds when Cameras are hidden and how many Seats there are.
   */
  readonly meshTable: Omit<MeshTable, "camerasHidden" | "seatCount" | "ownSeat">;
  readonly turnRelayChanged: () => void;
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

/**
 * How many signals a Seat may pass on to the same Presence, so that it cannot fill the send queue
 * of that game link. An honest page sends one for each attempt to connect, once per pause between
 * attempts at most.
 */
export const SIGNAL_LIMIT: Limit = { uses: 5, milliseconds: RETRY_PAUSE_MS };

type SeatedPlace = { kind: "seated"; seat: SeatId; claim?: PresenceClaim };

/** What a link is to the Moderator; a dismissed one gets nothing more. */
type Place =
  | { kind: "arriving"; arrival: ArrivalId; claim?: PresenceClaim }
  | SeatedPlace
  | { kind: "dismissed" };

/** What one Presence tells another one to connect with it directly. */
interface DirectSignal {
  readonly to: PresenceId;
  readonly from: PresenceId;
  readonly signal: string;
}

export function openSeatLinks(
  room: HostedRoom,
  storage: Pick<GameStorage, "seatProofs" | "keepSeatProofs" | "presences" | "keepPresences">,
  clock: Clock,
  game: SeatedGame,
  moderator: PresenceId,
  currentTurnRelay: () => TurnRelay | undefined,
): SeatLinks {
  let seatProofs = storage.seatProofs();
  const arrivals = writable<readonly Arrival[]>([]);
  const noSeats: ReadonlySet<SeatId> = new Set();
  const connectedSeats = writable(noSeats);
  const places = new Map<PeerLink, Place>();
  const presences = openSeatPresences(moderator, storage, clock, currentTurnRelay);
  const toldRosters = new WeakMap<PeerLink, Roster>();
  let roster: Roster;
  const mayPassOn = allowance(clock, SIGNAL_LIMIT);
  /** For a page that will probably return, only the latest from each sender. */
  const heldSignals = new Map<string, DirectSignal>();
  let takeSignal: (from: PresenceId, signal: string) => void = () => {};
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
    if (message?.type === "signal" && place?.kind === "seated") {
      passOnSignal(place, message.to, message.signal);
      return;
    }
    if (place?.kind !== "arriving" || message?.type !== "hello") {
      return;
    }
    if (message.seatProof === undefined) {
      const arrival = { id: place.arrival, playerName: message.playerName };
      places.set(link, { ...place, claim: message.presence });
      setWaiting([...waiting.filter((other) => other.id !== arrival.id), arrival]);
    } else {
      setWaiting(waiting.filter((other) => other.id !== place.arrival));
      returnToSeat(link, message.seatProof, message.presence);
    }
  }

  function returnToSeat(link: PeerLink, proof: SeatProof, claim: PresenceClaim) {
    const seat = Object.keys(seatProofs).find((other) => seatProofs[other] === proof);
    if (seat === undefined) {
      dismiss(link);
      return;
    }
    places.set(link, { kind: "seated", seat, claim });
    showGameTo(link, seat);
    followPlaces();
  }

  function seatedPages() {
    return [...places.values()].flatMap((place) =>
      place.kind === "seated" && place.claim !== undefined
        ? [{ ...place.claim, seat: place.seat }]
        : [],
    );
  }

  function followPlaces() {
    const pages = seatedPages();
    presences.follow(pages);
    tellRoster();
    sendHeldSignals();
    showConnectedSeats();
  }

  /** Also for a link that has just got its Seat while the Roster stayed as it was. */
  function tellRoster() {
    for (const [link, place] of places) {
      if (place.kind === "seated" && toldRosters.get(link) !== roster) {
        toldRosters.set(link, roster);
        send(link, { type: "roster", roster });
      }
    }
  }

  /** The sender is named here, so that no Player can pose as someone else. */
  function passOnSignal(place: SeatedPlace, to: PresenceId, signal: string) {
    const from = presenceAt(place);
    if (from === undefined || !presences.includes(to)) return;
    const seatAndReceiver = JSON.stringify([place.seat, to]);
    if (!mayPassOn(seatAndReceiver)) return;
    if (to === moderator) {
      takeSignal(from, signal);
    } else {
      sendSignal({ to, from, signal });
    }
  }

  function sendSignal(directSignal: DirectSignal) {
    const { to, from, signal } = directSignal;
    const link = [...places.keys()].findLast((other) => presenceAt(places.get(other)) === to);
    if (link !== undefined) {
      send(link, { type: "signal", from, signal });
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
  function presenceAt(place: Place | undefined): PresenceId | undefined {
    if (place?.kind !== "seated" || place.claim === undefined) return undefined;
    const { seat, claim: { id } } = place;
    return presences.includesAt(id, seat) ? id : undefined;
  }

  function forget(link: PeerLink) {
    const place = places.get(link);
    places.delete(link);
    if (place?.kind === "arriving") {
      setWaiting(waiting.filter((arrival) => arrival.id !== place.arrival));
    }
    followPlaces();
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
    presences.end((seat) => game.viewOf(seat) === undefined);
    followPlaces();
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
    const [link, place] = [...places].find(([, other]) =>
      other.kind === "arriving" && other.arrival === arrivalId) ?? [];
    if (arrival === undefined || link === undefined || place?.kind !== "arriving") {
      return undefined;
    }
    dismissHoldersOf(seat);
    presences.end((other) => other === seat);
    const proof = crypto.randomUUID();
    seatProofs = { ...seatProofs, [seat]: proof };
    storage.keepSeatProofs(seatProofs);
    places.set(link, { kind: "seated", seat, claim: place.claim });
    setWaiting(waiting.filter((other) => other !== arrival));
    send(link, { type: "seatProof", proof });
    followPlaces();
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
    presences.close();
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
    presences.close();
    room.close();
    places.forEach((_, link) => link.close());
  }

  const meshTable: SeatLinks["meshTable"] = {
    roster: presences.roster,
    sendSignal: (to, signal) => sendSignal({ to, from: moderator, signal }),
    onSignal: (listener) => {
      takeSignal = listener;
    },
  };

  presences.roster.subscribe((next) => {
    roster = next;
    tellRoster();
  });
  room.onArrival(welcome);

  return {
    arrivals,
    connectedSeats,
    meshTable,
    turnRelayChanged: presences.turnRelayChanged,
    admit,
    showGame,
    sayFarewell,
    close,
  };
}
