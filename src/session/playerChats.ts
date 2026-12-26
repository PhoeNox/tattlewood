// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { lockByRules } from "../chat/chatRules";
import {
  goesToModerator, isBetweenPlayers, messageIn, type ChatMessage, type ChatPartner, type Chats,
  type MessageId,
} from "../chat/chats";
import { chatsViewOf, nothingOfChats, type ChatsView, type Reach } from "../chat/chatsView";
import { chatText } from "../chat/chatText";
import {
  readDirectMessage, writeDirectMessage, type DirectMessage,
} from "../chat/directMessage";
import type { OpenMediaMesh, OtherMedia } from "../media/mesh";
import { personOf, type Presence } from "../media/presence";
import { allowance } from "../shared/allowance";
import type { Clock } from "../shared/clock";
import { writable } from "../shared/readable";
import { playerNameAt, type SeatId } from "../table/game";
import { isStillSeated, occupantsOf } from "../table/occupant";
import type { PersonId } from "../table/person";
import type { PlayerView } from "../table/playerView";
import { CHAT_LIMIT, type ChatControls } from "./chatControls";
import { openCopyDelivery } from "./copyDelivery";
import { openEnvelopes } from "./envelopes";
import type { SeatProof } from "./gameStorage";
import type { ChatModeratorMessage, PlayerMessage } from "./messages";
import type { PlayerStorage } from "./playerStorage";
import { openSeatChats } from "./seatChats";

/**
 * The Chats of the Player at this page. Those with other Players go over the direct connections,
 * and the browsers of the two keep them. Once a message has arrived, the Moderator's browser is
 * sent a copy of it if it was written while they read along, and a notice of it if everyone was to
 * see who writes to whom then and still is, and no other sign of them.
 */
export interface PlayerChats extends ChatControls {
  /** To be called before the first view of the Seat; its Chats are kept apart from all others. */
  readonly takeSeat: (proof: SeatProof) => void;
  /** To be called on each new link, whose first view may be of an earlier game. */
  readonly expectFirstView: () => void;
  /**
   * Takes each view; a new game, also after a return, begins with empty Chats, and what was private
   * to a Seat ends when it goes to someone else.
   */
  readonly followTable: (view: PlayerView) => void;
  readonly followModerator: (isHere: boolean) => void;
  readonly take: (message: ChatModeratorMessage) => void;
  /** Only what belongs to the own Seat, once it was deleted or handed to someone else. */
  readonly forget: () => void;
  /** What is stored stays as it is, for the next time the page is opened. */
  readonly close: () => void;
}

/** A message that no confirmation has come for within this time counts as not delivered. */
export const DELIVERY_LIMIT_MS = 10_000;

function isConnected({ connection }: OtherMedia) {
  return connection === "connected";
}

export function openPlayerChats(
  storage: Pick<PlayerStorage, "chatsOf">,
  clock: Clock,
  mesh: Pick<OpenMediaMesh, "own" | "others" | "sendText" | "onText">,
  say: (message: PlayerMessage) => void,
): PlayerChats {
  let ownProof: SeatProof | undefined;
  const kept = openSeatChats(storage, show);
  let view: PlayerView | undefined;
  let isModeratorHere = false;
  let tookPart = false;
  const copies = openCopyDelivery(clock, say, chatsWithCopies);
  const mayWrite = allowance<SeatId>(clock, CHAT_LIMIT);
  const envelopes = openEnvelopes();
  const chats = writable(nothingOfChats);
  let shownPeople = "";

  function takeSeat(proof: SeatProof) {
    if (proof === ownProof) return;
    ownProof = proof;
    kept.takeSeat(proof);
    view = undefined;
    tookPart = false;
    show();
  }

  function show() {
    shownPeople = peopleNow();
    const next = viewNow();
    chats.set(next);
  }

  function viewNow(): ChatsView {
    if (view === undefined) return nothingOfChats;
    const known = kept.now();
    const reach = reachNow(known);
    return chatsViewOf(known, view, view.ownSeat, reach);
  }

  function reachNow(known: Chats): Reach {
    const { takesPart } = get(mesh.own);
    const others = get(mesh.others);
    const connected = others.filter(
      (other) => isConnected(other) && isKnownPerson(known, other.presence),
    );
    return {
      moderator: isModeratorHere,
      takesPart,
      present: others.map(({ presence }) => personOf(presence)),
      connected: connected.map(({ presence }) => personOf(presence)),
    };
  }

  /**
   * Whether that Presence is of the Occupant whom both the view and the Chats have at the Seat.
   * After a hand-over the direct connection to the new person may be there before the view that
   * tells of them, and another tab may have heard of them before this one.
   */
  function isKnownPerson(known: Chats, { seat, handOvers }: Presence) {
    if (seat === undefined || view === undefined) return false;
    const occupant = { seat, handOvers };
    const inView = occupantsOf(view.seats);
    return isStillSeated(known.handOvers, occupant) && isStillSeated(inView, occupant);
  }

  /** The mesh tells of every word that someone speaks, which changes nothing here. */
  function followMesh() {
    giveUpLost();
    if (peopleNow() !== shownPeople) show();
  }

  /** All of the mesh that the Chats go by, to compare it with later. */
  function peopleNow() {
    const { takesPart } = get(mesh.own);
    const others = get(mesh.others).map((other) => [other.presence, isConnected(other)]);
    return JSON.stringify([takesPart, others]);
  }

  /**
   * Once this page takes part, no other page of the Seat does, so what is still under way between
   * two Players was sent before a reload or by a page that is gone.
   */
  function giveUpLost() {
    const { takesPart } = get(mesh.own);
    if (view === undefined || takesPart === tookPart) return;
    tookPart = takesPart;
    if (!takesPart) return;
    const lost = kept.now().messages.filter(isBetweenPlayers).map(({ id }) => id);
    kept.change({ type: "failed", ids: lost });
    copies.send();
  }

  function followTable(next: PlayerView) {
    view = next;
    kept.followTable(view);
    giveUpLost();
    show();
  }

  function followModerator(isHere: boolean) {
    isModeratorHere = isHere;
    // what was under way on a lost link may never have arrived
    if (isHere) copies.send();
    else copies.stopAwaiting();
    show();
  }

  /** Only from the page that takes part, so that no other tab of the Seat sends them as well. */
  function chatsWithCopies() {
    return isModeratorHere && get(mesh.own).takesPart ? kept.now() : undefined;
  }

  function take(message: ChatModeratorMessage) {
    if (message.type === "chats") kept.change({ type: "told", messages: message.messages });
    else if (message.type === "chat") kept.change({ type: "message", message: message.message });
    else if (message.type === "envelope") envelopes.show(message.envelope);
    else takeReceipt(message.ids);
  }

  function takeReceipt(ids: readonly MessageId[]) {
    copies.stopAwaiting();
    kept.change({ type: "copied", ids });
    copies.send();
  }

  function hear(from: PersonId, text: string) {
    const message = readDirectMessage(text);
    const sender = get(mesh.others).find(({ presence }) => personOf(presence) === from);
    if (message === undefined || sender === undefined) return;
    if (message.type === "message") takeDirectly(sender.presence, from, message);
    else takeConfirmation(sender.presence, from, message.id);
  }

  function takeConfirmation(presence: Presence, from: SeatId, id: MessageId) {
    const known = kept.now();
    if (!isKnownPerson(known, presence)) return;
    const awaited = known.messages.find((message) =>
      message.id === id && message.to === from && message.delivery !== undefined);
    if (awaited === undefined) return;
    const confirmedAt = clock.now();
    kept.change({ type: "delivered", id, phase: view?.phase, confirmedAt });
    copies.send();
    sendNotice(awaited);
  }

  /** Left out while the Moderator is offline, and not made up for. */
  function sendNotice({ to, mayBeNoticed }: ChatMessage) {
    const isSeen = view?.chatSettings.players.noticedBy === "everyone";
    if (!mayBeNoticed || !isSeen || !isModeratorHere) return;
    const { gameNumber, handOvers } = kept.now();
    say({ type: "chatNotice", gameNumber, to, handOvers: handOvers[to] });
  }

  /** Nobody is told why a message is refused; it ends as not delivered. */
  function takeDirectly(
    presence: Presence,
    from: SeatId,
    { id, gameNumber, text, readAlong }: Extract<DirectMessage, { type: "message" }>,
  ) {
    if (view === undefined || !mayWrite(from) || gameNumber !== view.gameNumber) return;
    const known = kept.now();
    if (!isKnownPerson(known, presence)) return;
    const { ownSeat, seats, phase } = view;
    const before = messageIn(known.messages, ownSeat, from, id);
    if (before === undefined) {
      if (lockByRules(view, from, ownSeat) !== undefined) return;
      const senderName = playerNameAt(seats, from);
      const message: ChatMessage = { id, from, to: ownSeat, senderName, text, phase, readAlong };
      kept.change({ type: "message", message });
    } else if (before.from !== from) {
      return;
    }
    // also for one written again, because the confirmation may have been lost
    sendDirectly(from, { type: "taken", id });
  }

  function sendDirectly(to: SeatId, message: DirectMessage) {
    const text = writeDirectMessage(message);
    mesh.sendText(to, text);
  }

  function isOpen(to: ChatPartner) {
    return viewNow().own.some(({ partner, lock }) => partner === to && lock === undefined);
  }

  function write(to: ChatPartner, typed: string) {
    const text = chatText(typed);
    if (text === undefined || view === undefined || !isOpen(to)) return;
    const { ownSeat, seats } = view;
    const senderName = playerNameAt(seats, ownSeat);
    const { readBy, noticedBy } = view.chatSettings.players;
    const isBetweenTwo = !goesToModerator(to);
    const readAlong = isBetweenTwo ? readBy === "moderatorToo" : undefined;
    const mayBeNoticed = isBetweenTwo ? noticedBy === "everyone" : undefined;
    const id = crypto.randomUUID();
    send({ id, from: ownSeat, to, senderName, text, readAlong, mayBeNoticed });
  }

  function writeAgain(id: MessageId) {
    const message = kept.now().messages.find(
      (other) => other.id === id && other.delivery === "failed",
    );
    if (message === undefined || !isOpen(message.to)) return;
    send(message);
  }

  /**
   * Shows the message at once. The Moderator's browser confirms it by sending it back, that of
   * another Player with its id.
   */
  function send(message: ChatMessage) {
    const { id, to, text, readAlong = false } = message;
    const attempt = (message.attempt ?? 0) + 1;
    kept.change({ type: "message", message: { ...message, delivery: "underWay", attempt } });
    if (goesToModerator(to)) say({ type: "chat", id, to, text });
    else {
      const { gameNumber } = kept.now();
      sendDirectly(to, { type: "message", id, gameNumber, text, readAlong });
    }
    clock.after(DELIVERY_LIMIT_MS, () => giveUpAttempt(id, attempt));
  }

  /** Not once any tab of the Seat has sent the message again. */
  function giveUpAttempt(id: MessageId, attempt: number) {
    const isLatest = kept.now().messages.some(
      (message) => message.id === id && message.attempt === attempt,
    );
    if (isLatest) kept.change({ type: "failed", ids: [id] });
  }

  function markRead(partner: ChatPartner) {
    if (view === undefined) return;
    kept.change({ type: "read", self: view.ownSeat, partner, hasAll: isModeratorHere });
  }

  function forget() {
    view = undefined;
    kept.forget();
    show();
  }

  function close() {
    copies.stopAwaiting();
    kept.close();
  }

  mesh.onText(hear);
  mesh.own.subscribe(followMesh);
  mesh.others.subscribe(followMesh);

  const { onEnvelope } = envelopes;
  return {
    chats, write, writeAgain, markRead, onEnvelope, takeSeat,
    expectFirstView: kept.expectFirstTable, followTable, followModerator, take, forget, close,
  };
}
