// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { chatTable, lockByRules } from "../chat/chatRules";
import {
  chatsAfter, isInChat, messageIn, moderatedChats, noChats, type ChatEvent, type ChatMessage,
  type ChatPartner,
} from "../chat/chats";
import { chatsViewOf, reachOfModerator } from "../chat/chatsView";
import { chatText } from "../chat/chatText";
import { emptyGame, handOversOf, playerNameAt, type Game, type SeatId } from "../table/game";
import { theModerator } from "../table/person";
import { allowance } from "./allowance";
import { CHAT_LIMIT, type ChatControls } from "./chatControls";
import type { Clock } from "./clock";
import { openEnvelopes } from "./envelopes";
import type { GameStorage } from "./gameStorage";
import type { ChatPlayerMessage } from "./messages";
import { writable } from "./readable";
import type { SeatedPage } from "./roomPresences";

/**
 * Keeps the Chats that go through the Moderator's browser, and tells the pages of them. Keeps the
 * copies of Player Chats as well, which no page is sent, and shows everyone an Envelope for each
 * notice of a Player Chat.
 */
export interface RoomChats {
  /** The Moderator's own. */
  readonly own: ChatControls;
  readonly followGame: (game: Game) => void;
  /** Takes all pages that are seated now, also several of one Seat. */
  readonly followPages: (pages: readonly SeatedPage[]) => void;
  /**
   * To be called after each view that is sent to a page: the first time, the page is told all that
   * is kept for it. Not when it gets the Seat, because the game does not know the new person yet.
   */
  readonly welcome: (page: SeatedPage) => void;
  /**
   * Takes what a page has written, and drops what its Seat may not write now. A message that is
   * already kept is sent back as it is, whatever its text says now. Copies and notices each have a
   * limit of their own; a batch of copies counts as one message against its limit.
   */
  readonly take: (page: SeatedPage, message: ChatPlayerMessage) => void;
}

/** A page is sent only the Chats that its Seat is in. */
function isSentTo(message: ChatMessage, seat: SeatId) {
  return moderatedChats.some((partner) => isInChat(message, seat, partner));
}

export function openRoomChats(
  storage: Pick<GameStorage, "chats" | "keepChats">, clock: Clock,
): RoomChats {
  let kept = { ...noChats, ...storage.chats() };
  let game = emptyGame;
  let pages: readonly SeatedPage[] = [];
  const welcomed = new WeakSet<SeatedPage>();
  const mayWrite = allowance<SeatId>(clock, CHAT_LIMIT);
  /** Apart from the own one of the messages, so that copies leave a Player all of theirs. */
  const maySendCopies = allowance<SeatId>(clock, CHAT_LIMIT);
  /**
   * Apart as well, so that a notice takes neither a message nor a batch of copies from a Seat. For
   * each sender and receiver, as the receiving pages count the messages.
   */
  const mayGiveNotice = allowance(clock, CHAT_LIMIT);
  const envelopes = openEnvelopes();
  const chats = writable(ownView());

  function ownView() {
    const table = chatTable(game);
    return chatsViewOf(kept, table, theModerator, reachOfModerator);
  }

  function change(event: ChatEvent) {
    const next = chatsAfter(kept, event);
    if (next === kept) return;
    kept = next;
    storage.keepChats(kept);
    show();
  }

  function show() {
    const view = ownView();
    chats.set(view);
  }

  function followGame(next: Game) {
    game = next;
    const table = chatTable(game);
    change({ type: "table", table });
    show();
  }

  function welcome(page: SeatedPage) {
    if (welcomed.has(page)) return;
    welcomed.add(page);
    const messages = kept.messages.filter((message) => isSentTo(message, page.seat));
    page.send({ type: "chats", messages });
  }

  function take(page: SeatedPage, message: ChatPlayerMessage) {
    if (message.type === "chat") takeChat(page, message);
    else if (message.type === "chatCopies") takeCopies(page, message);
    else takeNotice(page, message);
  }

  /**
   * Unlike a copy, it counts only while the settings have everyone see it. Whether the two may
   * write to each other now is not asked, because they might when the message arrived.
   */
  function takeNotice(
    page: SeatedPage,
    { gameNumber, to, handOvers }: Extract<ChatPlayerMessage, { type: "chatNotice" }>,
  ) {
    if (gameNumber !== game.gameNumber) return;
    const isSeen = game.chatSettings.players.noticedBy === "everyone";
    const isAnotherPlayer = to !== page.seat && isStillHeld(to, handOvers);
    if (!isSeen || !isAnotherPlayer) return;
    // only now, so that no count is kept for a receiver that is none
    if (!mayGiveNotice(`${page.seat} ${to}`)) return;
    const envelope = { from: page.seat, to };
    envelopes.show(envelope);
    pages.filter((other) => welcomed.has(other))
      .forEach((other) => other.send({ type: "envelope", envelope }));
  }

  /**
   * Takes them whatever the settings say now, because they were right when the messages were
   * written. Those of another game, or to someone who has left their Seat, are dropped, and the
   * page is told that they were taken as well, so that it does not send them again.
   */
  function takeCopies(
    page: SeatedPage,
    { gameNumber, messages }: Extract<ChatPlayerMessage, { type: "chatCopies" }>,
  ) {
    if (!maySendCopies(page.seat)) return;
    const senderName = playerNameAt(game.seats, page.seat);
    const current = messages.filter(({ to, handOvers }) =>
      gameNumber === game.gameNumber && isStillHeld(to, handOvers));
    const now = clock.now();
    const copies = current.map(({ handOvers: _, age, ...copy }): ChatMessage =>
      ({ ...copy, confirmedAt: now - age, from: page.seat, senderName }));
    change({ type: "copies", messages: copies });
    const ids = messages.map(({ id }) => id);
    page.send({ type: "chatCopiesTaken", ids });
  }

  /** Whether the Seat is still there and belongs to the same person as with so many hand-overs. */
  function isStillHeld(seat: SeatId, handOvers: number) {
    return game.seats.some((other) => other.id === seat && handOversOf(other) === handOvers);
  }

  function takeChat(
    page: SeatedPage, { id, to, text }: Extract<ChatPlayerMessage, { type: "chat" }>,
  ) {
    if (!mayWrite(page.seat)) return;
    const known = messageIn(kept.messages, page.seat, to, id);
    if (known === undefined) {
      const senderName = playerNameAt(game.seats, page.seat);
      add({ id, from: page.seat, to, senderName, text });
    } else if (known.from === page.seat) {
      // written again, because the confirmation may have been lost
      page.send({ type: "chat", message: known });
    }
  }

  function write(to: ChatPartner, typed: string) {
    const text = chatText(typed);
    const isSomeone = to === "table" || playerNameAt(game.seats, to) !== undefined;
    if (text === undefined || !isSomeone) return;
    const id = crypto.randomUUID();
    add({ id, from: theModerator, to, text });
  }

  function add(written: Omit<ChatMessage, "phase">) {
    const table = chatTable(game);
    if (lockByRules(table, written.from, written.to) !== undefined) return;
    const message: ChatMessage = { ...written, phase: table.phase };
    change({ type: "message", message });
    pages.filter((page) => welcomed.has(page) && isSentTo(message, page.seat))
      .forEach((page) => page.send({ type: "chat", message }));
  }

  function markRead(partner: ChatPartner) {
    change({ type: "read", self: theModerator, partner });
  }

  return {
    // the Moderator's own messages are kept at once, so that none is ever undelivered
    own: { chats, write, writeAgain: () => {}, markRead, onEnvelope: envelopes.onEnvelope },
    followGame,
    followPages: (next) => {
      pages = next;
    },
    welcome,
    take,
  };
}
