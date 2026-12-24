// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { chatTable, lockByRules } from "../chat/chatRules";
import {
  chatsAfter, noChats, type ChatEvent, type ChatMessage, type ChatPartner,
} from "../chat/chats";
import { chatsViewOf } from "../chat/chatsView";
import { chatText } from "../chat/chatText";
import { emptyGame, playerNameAt, type Game, type SeatId } from "../table/game";
import { theModerator } from "../table/person";
import { allowance, type Limit } from "./allowance";
import type { ChatControls } from "./chatControls";
import type { Clock } from "./clock";
import type { GameStorage } from "./gameStorage";
import type { ChatPlayerMessage } from "./messages";
import { writable } from "./readable";
import type { SeatedPage } from "./roomPresences";

/** Keeps the Chats that go through the Moderator's browser, and tells the pages of them. */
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
  /** Takes what a page has written, and drops what its Seat may not write now. */
  readonly take: (page: SeatedPage, message: ChatPlayerMessage) => void;
}

/** How much a Seat may write in all Chats together, so that a changed page cannot flood them. */
export const CHAT_LIMIT: Limit = { uses: 10, milliseconds: 10_000 };

export function openRoomChats(
  storage: Pick<GameStorage, "chats" | "keepChats">, clock: Clock,
): RoomChats {
  let kept = storage.chats() ?? noChats;
  let game = emptyGame;
  let pages: readonly SeatedPage[] = [];
  const welcomed = new WeakSet<SeatedPage>();
  const mayWrite = allowance<SeatId>(clock, CHAT_LIMIT);
  const chats = writable(ownView());

  function ownView() {
    const table = chatTable(game);
    return chatsViewOf(kept, table, { moderator: true });
  }

  function change(event: ChatEvent): boolean {
    const next = chatsAfter(kept, event);
    if (next === kept) return false;
    kept = next;
    storage.keepChats(kept);
    return true;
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
    page.send({ type: "chats", messages: kept.messages });
  }

  function take(page: SeatedPage, { id, to, text }: ChatPlayerMessage) {
    if (!mayWrite(page.seat)) return;
    const senderName = playerNameAt(game.seats, page.seat);
    add({ id, from: page.seat, to, senderName, text });
  }

  function write(to: ChatPartner, typed: string) {
    const text = chatText(typed);
    if (text === undefined) return;
    const id = crypto.randomUUID();
    add({ id, from: theModerator, to, text });
  }

  function add(written: Omit<ChatMessage, "phase">) {
    const table = chatTable(game);
    if (lockByRules(table) !== undefined) return;
    const message: ChatMessage = { ...written, phase: table.phase };
    if (!change({ type: "message", message })) return;
    pages.filter((page) => welcomed.has(page))
      .forEach((page) => page.send({ type: "chat", message }));
    show();
  }

  return {
    own: { chats, write },
    followGame,
    followPages: (next) => {
      pages = next;
    },
    welcome,
    take,
  };
}
