// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom, PeerLink } from "../connection/room";
import type { SeatId } from "../table/game";
import type { TalkAction } from "../talk/talkAction";
import { allowance, type Limit } from "./allowance";
import type { Clock } from "./clock";
import { QUESTION_LIMIT } from "./commonTime";
import {
  readPlayerMessage, writeMessage, type ModeratorMessage, type PlayerMessage,
} from "./messages";
import { writable, type Readable } from "./readable";
import type { RoomChats } from "./roomChats";
import type { RoomTalks } from "./roomTalks";
import type { PlayerPage, SeatedPage, SeatedPages } from "./seatedPages";

export type ArrivalId = number;

/** A connected Player without a Seat. */
export interface Arrival {
  readonly id: ArrivalId;
  readonly playerName: string;
}

/** Takes what comes in on each link, from the arrival of a Player to the farewell. */
export interface SeatLinks {
  readonly arrivals: Readable<readonly Arrival[]>;
  /** Gives the Seat to the arrival, unless they are gone. */
  readonly admit: (arrival: ArrivalId, seat: SeatId) => void;
  /** Closes the Room for good and tells every connected Player, also one who connects later. */
  readonly sayFarewell: () => void;
  /**
   * Closes the Room without a word, so that the Players try to return. Cuts no link that still
   * has a farewell to deliver.
   */
  readonly close: () => void;
}

/** How long a Player gets to take the news of a closed Room before the link is cut. */
export const FAREWELL_LIMIT_MS = 5_000;

/** How many Talk Requests a Seat may send, so that a changed page cannot flood the others. */
export const TALK_REQUEST_LIMIT: Limit = { uses: 10, milliseconds: 10_000 };

/** What a link is to the Moderator. */
type Place =
  /** The page is there once the Player has introduced themselves. */
  | { kind: "arriving"; arrival: ArrivalId; page?: PlayerPage }
  /** The page is missing if it came back to a Seat that is not theirs any more. */
  | { kind: "admitted"; page?: SeatedPage };

export function openSeatLinks(
  room: HostedRoom,
  clock: Clock,
  pages: SeatedPages,
  talks: Pick<RoomTalks, "act">,
  chats: Pick<RoomChats, "take">,
): SeatLinks {
  const arrivals = writable<readonly Arrival[]>([]);
  const places = new Map<PeerLink, Place>();
  const mayAskTime = allowance<PeerLink>(clock, QUESTION_LIMIT);
  const maySendTalkRequest = allowance<SeatId>(clock, TALK_REQUEST_LIMIT);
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
    if (place === undefined || message === undefined) return;
    if (place.kind === "arriving") {
      if (message.type === "askTime") tellTime(link, message.askedAt);
      if (message.type === "hello" && place.page === undefined) introduce(link, place, message);
    } else if (place.page !== undefined && pages.includes(place.page)) {
      takeFromSeat(link, place.page, message);
    }
  }

  function introduce(
    link: PeerLink,
    place: Extract<Place, { kind: "arriving" }>,
    { playerName, seatProof, presence }: Extract<PlayerMessage, { type: "hello" }>,
  ) {
    const page: PlayerPage = { claim: presence, send: (message) => send(link, message) };
    if (seatProof === undefined) {
      const arrival = { id: place.arrival, playerName };
      places.set(link, { ...place, page });
      setWaiting([...waiting, arrival]);
    } else {
      const seatedPage = pages.returnToSeat(page, seatProof);
      places.set(link, { kind: "admitted", page: seatedPage });
    }
  }

  function takeFromSeat(link: PeerLink, page: SeatedPage, message: PlayerMessage) {
    switch (message.type) {
      case "hello": return;
      case "askTime": return tellTime(link, message.askedAt);
      case "act": return pages.act(page, message.number, message.action);
      case "signal": return pages.passOn(page, message.to, message.signal);
      case "talk": return takeTalkAction(page, message.action);
      default: return chats.take(page, message);
    }
  }

  function tellTime(link: PeerLink, askedAt: number) {
    if (!mayAskTime(link)) return;
    const moderatorTime = clock.steadyNow();
    send(link, { type: "time", askedAt, moderatorTime });
  }

  function takeTalkAction(page: SeatedPage, action: TalkAction) {
    if (!pages.takesPart(page)) return;
    if (action.type === "ask" && !maySendTalkRequest(page.seat)) return;
    talks.act(page.seat, action);
  }

  function forget(link: PeerLink) {
    const place = places.get(link);
    places.delete(link);
    if (place?.kind === "arriving") {
      setWaiting(waiting.filter((arrival) => arrival.id !== place.arrival));
    } else if (place?.page !== undefined) {
      pages.leave(place.page);
    }
  }

  function send(link: PeerLink, message: ModeratorMessage) {
    const text = writeMessage(message);
    link.send(text);
  }

  function admit(arrivalId: ArrivalId, seat: SeatId) {
    const arrival = waiting.find((other) => other.id === arrivalId);
    const [link, place] = [...places].find(([, other]) =>
      other.kind === "arriving" && other.arrival === arrivalId) ?? [];
    if (
      arrival === undefined || link === undefined
      || place?.kind !== "arriving" || place.page === undefined
    ) {
      return;
    }
    setWaiting(waiting.filter((other) => other !== arrival));
    const page = pages.admit(place.page, seat, arrival.playerName);
    places.set(link, { kind: "admitted", page });
  }

  function sayFarewell() {
    isRoomClosed = true;
    pages.close();
    room.close();
    places.forEach((_, link) => sayFarewellTo(link));
    places.clear();
    setWaiting([]);
  }

  /** Closing at once could drop the news, which the Player closes the link on. */
  function sayFarewellTo(link: PeerLink) {
    send(link, { type: "roomClosed" });
    const cancel = clock.after(FAREWELL_LIMIT_MS, link.close);
    void link.closed.then(cancel);
  }

  function close() {
    pages.close();
    room.close();
    places.forEach((_, link) => link.close());
  }

  room.onArrival(welcome);

  return { arrivals, admit, sayFarewell, close };
}
