// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { chatTable, lockByRules } from "../chat/chatRules";
import {
  chatsAfter, isInChat, messageIn, moderatedChats, noChats, type ChatEvent, type ChatMessage,
  type ChatPartner,
} from "../chat/chats";
import { chatsViewOf, reachOfModerator } from "../chat/chatsView";
import { chatText } from "../chat/chatText";
import { allowance } from "../shared/allowance";
import type { Clock } from "../shared/clock";
import { writable } from "../shared/readable";
import { emptyGame, playerNameAt, type Game, type SeatId } from "../table/game";
import { isStillSeated, occupantsOf } from "../table/occupant";
import { theModerator } from "../table/person";
import { CHAT_LIMIT, type ChatControls } from "./chatControls";
import { openEnvelopes } from "./envelopes";
import type { GameStorage } from "./gameStorage";
import type { ChatModeratorMessage, ChatPlayerMessage } from "./messages";

/** A message or an Envelope that has just come about. */
export interface ChatNews {
  readonly message: ChatModeratorMessage;
  /** Nobody on another Seat may learn of it. */
  readonly isFor: (seat: SeatId) => boolean;
}

/** What a Seat may know of the Chats, and what its Player may write. */
export interface SeatedChats {
  /** Only the Chats that this Seat is in, for its Occupant in the game followed last. */
  readonly keptFor: (seat: SeatId) => readonly ChatMessage[];
  /** Calls the listener once for each message and each Envelope. */
  readonly onNews: (listener: (news: ChatNews) => void) => void;
  /**
   * Takes what a page of this Seat has written, drops what the Seat may not write now, and returns
   * the answer for that page alone, if there is any. A message that is already kept is the answer
   * as it is, whatever its text says now. Copies and notices each have a limit of their own; a
   * batch of copies counts as one message against its limit.
   */
  readonly take: (
    seat: SeatId, message: ChatPlayerMessage,
  ) => ChatModeratorMessage | undefined;
  readonly followGame: (game: Game) => void;
}

/**
 * Keeps the Chats that go through the Moderator's browser. Keeps the copies of Player Chats as
 * well, which are for no Seat, and shows everyone an Envelope for each notice of a Player Chat.
 */
export interface RoomChats extends SeatedChats {
  /** The Moderator's own. */
  readonly own: ChatControls;
}

function isKnownTo(message: ChatMessage, seat: SeatId) {
  return moderatedChats.some((partner) => isInChat(message, seat, partner));
}

export function openRoomChats(
  storage: Pick<GameStorage, "chats" | "keepChats">, clock: Clock,
): RoomChats {
  let kept = { ...noChats, ...storage.chats() };
  let game = emptyGame;
  let tellNews: (news: ChatNews) => void = () => {};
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

  function take(seat: SeatId, message: ChatPlayerMessage) {
    switch (message.type) {
      case "chat": return takeChat(seat, message);
      case "chatCopies": return takeCopies(seat, message);
      case "chatNotice": return takeNotice(seat, message);
      default:
        message satisfies never;
        return undefined;
    }
  }

  /**
   * Unlike a copy, it counts only while the settings have everyone see it. Whether the two may
   * write to each other now is not asked, because they might when the message arrived.
   */
  function takeNotice(
    from: SeatId,
    { gameNumber, to, handOvers }: Extract<ChatPlayerMessage, { type: "chatNotice" }>,
  ): undefined {
    if (gameNumber !== game.gameNumber) return;
    const isSeen = game.chatSettings.players.noticedBy === "everyone";
    const occupants = occupantsOf(game.seats);
    const isAnotherPlayer =
      to !== from && isStillSeated(occupants, { seat: to, handOvers });
    if (!isSeen || !isAnotherPlayer) return;
    // only now, so that no count is kept for a receiver that is none
    if (!mayGiveNotice(`${from} ${to}`)) return;
    const envelope = { from, to };
    envelopes.show(envelope);
    tellNews({ message: { type: "envelope", envelope }, isFor: () => true });
  }

  /**
   * Takes them whatever the settings say now, because they were right when the messages were
   * written. Those of another game, or to someone who has left their Seat, are dropped, and the
   * page is told that they were taken as well, so that it does not send them again.
   */
  function takeCopies(
    from: SeatId,
    { gameNumber, messages }: Extract<ChatPlayerMessage, { type: "chatCopies" }>,
  ): ChatModeratorMessage | undefined {
    if (!maySendCopies(from)) return undefined;
    const senderName = playerNameAt(game.seats, from);
    const occupants = occupantsOf(game.seats);
    const current = messages.filter(({ to, handOvers }) =>
      gameNumber === game.gameNumber && isStillSeated(occupants, { seat: to, handOvers }));
    const now = clock.now();
    const copies = current.map(({ handOvers: _, age, ...copy }): ChatMessage =>
      ({ ...copy, confirmedAt: now - age, from, senderName }));
    change({ type: "copies", messages: copies });
    const ids = messages.map(({ id }) => id);
    return { type: "chatCopiesTaken", ids };
  }

  function takeChat(
    from: SeatId, { id, to, text }: Extract<ChatPlayerMessage, { type: "chat" }>,
  ): ChatModeratorMessage | undefined {
    if (!mayWrite(from)) return undefined;
    const known = messageIn(kept.messages, from, to, id);
    if (known === undefined) {
      const senderName = playerNameAt(game.seats, from);
      add({ id, from, to, senderName, text });
      return undefined;
    }
    // written again, because the confirmation may have been lost
    return known.from === from ? { type: "chat", message: known } : undefined;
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
    tellNews({ message: { type: "chat", message }, isFor: (seat) => isKnownTo(message, seat) });
  }

  function markRead(partner: ChatPartner) {
    change({ type: "read", self: theModerator, partner });
  }

  return {
    // the Moderator's own messages are kept at once, so that none is ever undelivered
    own: { chats, write, writeAgain: () => {}, markRead, onEnvelope: envelopes.onEnvelope },
    keptFor: (seat) => kept.messages.filter((message) => isKnownTo(message, seat)),
    onNews: (listener) => {
      tellNews = listener;
    },
    take,
    followGame,
  };
}
