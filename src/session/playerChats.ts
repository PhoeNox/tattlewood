// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { lockByRules } from "../chat/chatRules";
import {
  chatsAfter, goesToModerator, isBetweenPlayers, messageIn, noChats, type ChatEvent,
  type ChatMessage, type ChatPartner, type MessageId,
} from "../chat/chats";
import { chatsViewOf, nothingOfChats, type Reach } from "../chat/chatsView";
import { chatText } from "../chat/chatText";
import {
  readDirectMessage, writeDirectMessage, type DirectMessage,
} from "../chat/directMessage";
import { toStore, withStored } from "../chat/storedChats";
import type { OpenMediaMesh } from "../media/mesh";
import { personOf, type Presence } from "../media/presence";
import { playerNameAt, type SeatId } from "../table/game";
import type { PersonId } from "../table/person";
import type { PlayerView } from "../table/playerView";
import { allowance } from "./allowance";
import { CHAT_LIMIT, type ChatControls } from "./chatControls";
import type { Clock } from "./clock";
import type { ChatModeratorMessage, PlayerMessage } from "./messages";
import type { SeatProof } from "./gameStorage";
import type { PlayerStorage, SeatChats } from "./playerStorage";
import { writable } from "./readable";

/**
 * The Chats of the Player at this page. Those with other Players go over the direct connections,
 * and the browsers of the two keep them. The Moderator's browser is sent a copy of what was written
 * while they read along, once it has arrived, and no other sign of them.
 */
export interface PlayerChats extends ChatControls {
  /** To be called before the first view of the Seat; its Chats are kept apart from all others. */
  readonly takeSeat: (proof: SeatProof) => void;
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

/**
 * A message that no confirmation has come for within this time counts as not delivered, and a batch
 * of copies is sent again.
 */
export const DELIVERY_LIMIT_MS = 10_000;

export function openPlayerChats(
  storage: Pick<PlayerStorage, "chatsOf">,
  clock: Clock,
  mesh: Pick<OpenMediaMesh, "own" | "others" | "sendText" | "onText">,
  say: (message: PlayerMessage) => void,
  moderatorNow: () => number,
): PlayerChats {
  let ownProof: SeatProof | undefined;
  /** None before this page has a Seat. */
  let kept: SeatChats | undefined;
  let stopFollowing = () => {};
  let known = noChats;
  let view: PlayerView | undefined;
  let isModeratorHere = false;
  let tookPart = false;
  let isClosed = false;
  /** Set while a batch of copies awaits the Moderator's word, and the next one has to wait. */
  let cancelRetry: (() => void) | undefined;
  const mayWrite = allowance<SeatId>(clock, CHAT_LIMIT);
  const chats = writable(nothingOfChats);
  let shownReach = "";

  function takeSeat(proof: SeatProof) {
    if (proof === ownProof) return;
    stopFollowing();
    ownProof = proof;
    kept = storage.chatsOf(proof);
    stopFollowing = kept.onChangedElsewhere(followOtherTabs);
    known = noChats;
    view = undefined;
    tookPart = false;
    show();
  }

  function show() {
    const reach = reachNow();
    shownReach = JSON.stringify(reach);
    const shown = view === undefined
      ? nothingOfChats
      : chatsViewOf(known, view, view.ownSeat, reach);
    chats.set(shown);
  }

  function reachNow(): Reach {
    const { takesPart } = get(mesh.own);
    const others = get(mesh.others);
    const connected = others.filter(
      ({ connection, presence }) => connection === "connected" && isKnownPerson(presence),
    );
    return {
      moderator: isModeratorHere,
      takesPart,
      present: others.map(({ presence }) => personOf(presence)),
      connected: connected.map(({ presence }) => personOf(presence)),
    };
  }

  /**
   * Whether the Seat belongs to the same person for that Presence as in the view and in the Chats.
   * After a hand-over the direct connection to the new person may be there before the view that
   * tells of them, and another tab may have heard of them before this one.
   */
  function isKnownPerson({ seat, handOvers }: Presence) {
    if (seat === undefined || view === undefined) return false;
    return known.handOvers[seat] === handOvers
      && view.seats.some((other) => other.id === seat && other.handOvers === handOvers);
  }

  /** The mesh tells of every word that someone speaks, which changes nothing here. */
  function followMesh() {
    giveUpLost();
    const reach = reachNow();
    if (JSON.stringify(reach) !== shownReach) show();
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
    takeOverStored();
    const lost = known.messages.filter(isBetweenPlayers).map(({ id }) => id);
    change({ type: "failed", ids: lost });
    sendCopies();
  }

  function takeOverStored() {
    const stored = kept?.read();
    if (stored !== undefined) known = withStored(known, stored);
  }

  function change(event: ChatEvent) {
    if (isClosed) return;
    takeOverStored();
    const next = chatsAfter(known, event);
    if (next === known) return;
    known = next;
    store(event);
    // the marks of other tabs may be at messages that this one has only now been told of
    takeOverStored();
    show();
  }

  /** Not while this tab has yet to hear of a new game that another one knows already. */
  function store(event: ChatEvent) {
    const stored = kept?.read();
    if (stored !== undefined && stored.gameNumber > known.gameNumber) return;
    const hasReadAll = event.type === "read" && isModeratorHere;
    const next = toStore(known, stored, hasReadAll ? event.partner : undefined);
    if (JSON.stringify(next) !== JSON.stringify(stored)) kept?.keep(next);
  }

  function followOtherTabs() {
    takeOverStored();
    show();
  }

  function followTable(next: PlayerView) {
    view = next;
    const { gameNumber } = view;
    // what another tab has stored of the new game counts, so it is taken over before the table is
    if (gameNumber !== known.gameNumber) known = { ...noChats, gameNumber };
    takeOverStored();
    // another tab may have heard of a later table already, whose Seats this view does not know
    if (view.seatingNumber >= known.seatingNumber) change({ type: "table", table: view });
    giveUpLost();
    show();
  }

  function followModerator(isHere: boolean) {
    isModeratorHere = isHere;
    // what was under way on a lost link may never have arrived
    if (isHere) sendCopies();
    else stopAwaitingCopies();
    show();
  }

  /**
   * Sends all that are due in one batch, which counts as one against the limit of copies, however
   * long the Moderator was away. Only from the page that takes part, so that no other tab of the
   * Seat sends them as well.
   */
  function sendCopies() {
    if (!isModeratorHere || !get(mesh.own).takesPart || cancelRetry !== undefined) return;
    const due = known.messages.filter(({ copyDue }) => copyDue);
    if (due.length === 0) return;
    const { gameNumber, handOvers } = known;
    const messages = due.map(({ id, to, text, phase, confirmedAt }) =>
      ({ id, to, handOvers: handOvers[to], text, phase, confirmedAt: confirmedAt! }));
    say({ type: "chatCopies", gameNumber, messages });
    // the Moderator's browser gives no answer to a batch that is over its limit
    cancelRetry = clock.after(DELIVERY_LIMIT_MS, () => {
      cancelRetry = undefined;
      sendCopies();
    });
  }

  function stopAwaitingCopies() {
    cancelRetry?.();
    cancelRetry = undefined;
  }

  function take(message: ChatModeratorMessage) {
    if (message.type === "chats") change({ type: "told", messages: message.messages });
    else if (message.type === "chat") change({ type: "message", message: message.message });
    else takeReceipt(message.ids);
  }

  function takeReceipt(ids: readonly MessageId[]) {
    stopAwaitingCopies();
    change({ type: "copied", ids });
    sendCopies();
  }

  function hear(from: PersonId, text: string) {
    const message = readDirectMessage(text);
    const sender = get(mesh.others).find(({ presence }) => personOf(presence) === from);
    if (message === undefined || sender === undefined) return;
    if (message.type === "message") takeDirectly(sender.presence, from, message);
    else if (isKnownPerson(sender.presence)) takeConfirmation(from, message.id);
  }

  function takeConfirmation(from: SeatId, id: MessageId) {
    const isAwaited = known.messages.some((message) =>
      message.id === id && message.to === from && message.delivery !== undefined);
    if (!isAwaited) return;
    const confirmedAt = moderatorNow();
    change({ type: "delivered", ids: [id], phase: view?.phase, confirmedAt });
    sendCopies();
  }

  /** Nobody is told why a message is refused; it ends as not delivered. */
  function takeDirectly(
    presence: Presence,
    from: SeatId,
    { id, gameNumber, text, readAlong }: Extract<DirectMessage, { type: "message" }>,
  ) {
    if (view === undefined || !mayWrite(from) || gameNumber !== view.gameNumber) return;
    takeOverStored();
    if (!isKnownPerson(presence)) return;
    const { ownSeat, seats, phase } = view;
    const before = messageIn(known.messages, ownSeat, from, id);
    if (before === undefined) {
      if (lockByRules(view, from, ownSeat) !== undefined) return;
      const senderName = playerNameAt(seats, from);
      const message: ChatMessage = { id, from, to: ownSeat, senderName, text, phase, readAlong };
      change({ type: "message", message });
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
    return get(chats).own.some(({ partner, lock }) => partner === to && lock === undefined);
  }

  function write(to: ChatPartner, typed: string) {
    followOtherTabs();
    const text = chatText(typed);
    if (text === undefined || view === undefined || !isOpen(to)) return;
    const { ownSeat, seats } = view;
    const senderName = playerNameAt(seats, ownSeat);
    const isRead = view.chatSettings.players.readBy === "moderatorToo";
    const readAlong = goesToModerator(to) ? undefined : isRead;
    send({ id: crypto.randomUUID(), from: ownSeat, to, senderName, text, readAlong });
  }

  function writeAgain(id: MessageId) {
    followOtherTabs();
    const message = known.messages.find((other) => other.id === id && other.delivery === "failed");
    if (message === undefined || !isOpen(message.to)) return;
    send(message);
  }

  /**
   * Shows the message at once. The Moderator's browser confirms it by sending it back, that of
   * another Player with its id.
   */
  function send(message: ChatMessage) {
    const { id, to, text, readAlong = false } = message;
    change({ type: "message", message: { ...message, delivery: "underWay" } });
    if (goesToModerator(to)) say({ type: "chat", id, to, text });
    else {
      const { gameNumber } = known;
      sendDirectly(to, { type: "message", id, gameNumber, text, readAlong });
    }
    clock.after(DELIVERY_LIMIT_MS, () => change({ type: "failed", ids: [id] }));
  }

  function markRead(partner: ChatPartner) {
    if (view !== undefined) change({ type: "read", self: view.ownSeat, partner });
  }

  function forget() {
    known = noChats;
    view = undefined;
    kept?.forget();
    show();
  }

  function close() {
    isClosed = true;
    stopAwaitingCopies();
    stopFollowing();
  }

  mesh.onText(hear);
  mesh.own.subscribe(followMesh);
  mesh.others.subscribe(followMesh);

  return {
    chats, write, writeAgain, markRead, takeSeat, followTable, followModerator, take, forget, close,
  };
}
