// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom, PeerLink } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import type { MeshTransport } from "../media/mesh";
import type { PresenceClaim, PresenceId } from "../media/presence";
import type { SeatId } from "../table/game";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import type { TalkAction } from "../talk/talkAction";
import { allowance, type Limit } from "./allowance";
import type { Clock } from "./clock";
import { QUESTION_LIMIT } from "./commonTime";
import type { GameStorage, SeatProof } from "./gameStorage";
import {
  isChatPlayerMessage, readPlayerMessage, writeMessage, type ModeratorMessage,
} from "./messages";
import { writable, type Readable } from "./readable";
import type { RoomChats } from "./roomChats";
import { openRoomPresences, type SeatedPage } from "./roomPresences";
import type { RoomTalks } from "./roomTalks";
import { openSeatActions } from "./seatActions";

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
  /**
   * Returns whether the action changed the game, which then everyone has been shown; otherwise
   * nobody has been.
   */
  readonly act: (seat: SeatId, action: PlayerAction) => boolean;
  /** How often the Seat went to another person. */
  readonly handOversOf: (seat: SeatId) => number;
}

/** Knows which link belongs to which Seat, from the arrival of a Player to the farewell. */
export interface SeatLinks {
  readonly arrivals: Readable<readonly Arrival[]>;
  readonly connectedSeats: Readable<ReadonlySet<SeatId>>;
  /** For the Moderator's own page. */
  readonly meshTransport: MeshTransport;
  readonly turnRelayChanged: () => void;
  /**
   * Gives the Seat to the arrival, dismisses whoever held it and returns the name of its new
   * Player, or undefined if the arrival is gone. The Player sees the table with the next showGame,
   * and only then the others learn of their Presence, after the view that tells of the hand-over.
   */
  readonly admit: (arrival: ArrivalId, seat: SeatId) => string | undefined;
  /**
   * Sends every seated Player their view, preceded by the Role Set if it is new to them, and
   * dismisses those whose Seat is gone.
   */
  readonly showGame: () => void;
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

/** What a link is to the Moderator; a dismissed one gets nothing more. */
type Place =
  /** The claim is there once the Player has introduced themselves. */
  | { kind: "arriving"; arrival: ArrivalId; claim?: PresenceClaim }
  | ({ kind: "seated" } & SeatedPage)
  | { kind: "dismissed" };

export function openSeatLinks(
  room: HostedRoom,
  storage: Pick<GameStorage, "seatProofs" | "keepSeatProofs" | "presences" | "keepPresences">,
  clock: Clock,
  game: SeatedGame,
  talks: RoomTalks,
  chats: Omit<RoomChats, "own" | "followGame">,
  moderator: PresenceId,
  currentTurnRelay: () => TurnRelay | undefined,
): SeatLinks {
  let seatProofs = storage.seatProofs();
  const arrivals = writable<readonly Arrival[]>([]);
  const noSeats: ReadonlySet<SeatId> = new Set();
  const connectedSeats = writable(noSeats);
  const places = new Map<PeerLink, Place>();
  /** The last message about the Role Set on each link. */
  const toldRoleSets = new WeakMap<PeerLink, string>();
  const noRoleSet = writeMessage({ type: "roleSet" });
  const mayAskTime = allowance<PeerLink>(clock, QUESTION_LIMIT);
  const maySendTalkRequest = allowance<SeatId>(clock, TALK_REQUEST_LIMIT);
  const presences = openRoomPresences(
    moderator, storage, clock, currentTurnRelay, game.handOversOf,
  );
  const actions = openSeatActions(clock, game.act, answer);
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
    if (message?.type === "askTime" && place !== undefined && place.kind !== "dismissed") {
      if (mayAskTime(link)) {
        send(link, { type: "time", askedAt: message.askedAt, moderatorTime: clock.steadyNow() });
      }
      return;
    }
    if (message?.type === "act" && place?.kind === "seated") {
      actions.take(link, place.seat, message.number, message.action);
      return;
    }
    if (message?.type === "signal" && place?.kind === "seated") {
      presences.passOn(place, message.to, message.signal);
      return;
    }
    if (message?.type === "talk" && place?.kind === "seated") {
      if (presences.takesPart(place)) takeTalkAction(place.seat, message.action);
      return;
    }
    if (message !== undefined && isChatPlayerMessage(message) && place?.kind === "seated") {
      chats.take(place, message);
      return;
    }
    if (place?.kind !== "arriving" || message?.type !== "hello" || place.claim !== undefined) {
      return;
    }
    if (message.seatProof === undefined) {
      const arrival = { id: place.arrival, playerName: message.playerName };
      places.set(link, { ...place, claim: message.presence });
      setWaiting([...waiting, arrival]);
    } else {
      returnToSeat(link, message.seatProof, message.presence);
    }
  }

  function takeTalkAction(seat: SeatId, action: TalkAction) {
    if (action.type === "ask" && !maySendTalkRequest(seat)) return;
    talks.act(seat, action);
  }

  function returnToSeat(link: PeerLink, proof: SeatProof, claim: PresenceClaim) {
    const seat = Object.keys(seatProofs).find((other) => seatProofs[other] === proof);
    if (seat === undefined) {
      dismiss(link);
      return;
    }
    const page = seatPage(link, seat, claim);
    showGameTo(link, page);
    followPlaces();
  }

  function seatPage(link: PeerLink, seat: SeatId, claim: PresenceClaim | undefined) {
    const sendToLink = (message: ModeratorMessage) => send(link, message);
    const page = { kind: "seated" as const, seat, claim, send: sendToLink };
    places.set(link, page);
    return page;
  }

  function seatedPages() {
    return [...places.values()].filter((place) => place.kind === "seated");
  }

  function followPlaces() {
    const pages = seatedPages();
    presences.follow(pages);
    chats.followPages(pages);
    followTalkers();
    showConnectedSeats();
  }

  function followTalkers() {
    const pages = seatedPages().filter(presences.takesPart);
    talks.followPages(pages);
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
    const seats = seatedPages().map(({ seat }) => seat);
    const distinctSeats = new Set(seats);
    connectedSeats.set(distinctSeats);
  }

  function showGame() {
    for (const [link, place] of places) {
      if (place.kind === "seated") {
        showGameTo(link, place);
      }
    }
    presences.end((seat) => game.viewOf(seat) === undefined);
    followPlaces();
  }

  function answer(link: PeerLink) {
    const place = places.get(link);
    if (place?.kind === "seated") {
      showGameTo(link, place);
    }
  }

  function showGameTo(link: PeerLink, page: SeatedPage) {
    const playerView = game.viewOf(page.seat);
    if (playerView === undefined) {
      dismiss(link);
      return;
    }
    const { roleSet, ...view } = playerView;
    tellRoleSet(link, roleSet);
    const lastAction = actions.lastOn(link);
    const moderatorTime = clock.steadyNow();
    send(link, { type: "view", view, lastAction, moderatorTime });
    chats.welcome(page);
  }

  function tellRoleSet(link: PeerLink, roleSet: PlayerView["roleSet"]) {
    const text = writeMessage({ type: "roleSet", roleSet });
    if (text !== (toldRoleSets.get(link) ?? noRoleSet)) {
      toldRoleSets.set(link, text);
      link.send(text);
    }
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
    seatPage(link, seat, place.claim);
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

  // an older page of a Seat may take part again without any news of a link
  presences.meshTransport.roster.subscribe(followTalkers);
  room.onArrival(welcome);

  return {
    arrivals,
    connectedSeats,
    meshTransport: presences.meshTransport,
    turnRelayChanged: presences.turnRelayChanged,
    admit,
    showGame,
    sayFarewell,
    close,
  };
}
