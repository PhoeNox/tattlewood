// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import {
  chatsAfter, noChats, type ChatEvent, type ChatMessage, type ChatPartner, type MessageId,
} from "../chat/chats";
import { chatsViewOf, nothingOfChats } from "../chat/chatsView";
import { chatText } from "../chat/chatText";
import type { PlayerView } from "../table/playerView";
import type { ChatControls } from "./chatControls";
import type { Clock } from "./clock";
import { goesToModerator, type ChatModeratorMessage, type PlayerMessage } from "./messages";
import type { PlayerStorage } from "./playerStorage";
import { writable } from "./readable";

/** The Chats of the Player at this page. */
export interface PlayerChats extends ChatControls {
  /**
   * Takes each view; a new game, also after a return, begins with empty Chats, and what was private
   * to a Seat ends when it goes to someone else.
   */
  readonly followTable: (view: PlayerView) => void;
  readonly followModerator: (isHere: boolean) => void;
  readonly take: (message: ChatModeratorMessage) => void;
  /** For a Seat that was deleted or handed to someone else, and for a closed Room. */
  readonly forget: () => void;
}

/** A message that no confirmation has come for within this time counts as not delivered. */
export const DELIVERY_LIMIT_MS = 10_000;

export function openPlayerChats(
  storage: Pick<PlayerStorage, "chats" | "keepChats" | "forgetChats">,
  clock: Clock,
  say: (message: PlayerMessage) => void,
): PlayerChats {
  let known = { ...noChats, ...storage.chats() };
  let view: PlayerView | undefined;
  let isModeratorHere = false;
  const chats = writable(nothingOfChats);

  function show() {
    const shown = view === undefined
      ? nothingOfChats
      : chatsViewOf(known, view, view.ownSeat, { moderator: isModeratorHere });
    chats.set(shown);
  }

  function change(event: ChatEvent) {
    const next = chatsAfter(known, event);
    if (next === known) return;
    // only then, so that another tab of this Seat does not undo what was read in this one
    const isStoredChanged = next.gameNumber !== known.gameNumber
      || next.handOvers !== known.handOvers
      || next.lastRead !== known.lastRead;
    known = next;
    // the messages are not stored, because the Moderator's browser tells them again
    if (isStoredChanged) storage.keepChats({ ...known, messages: [] });
    show();
  }

  function followTable(next: PlayerView) {
    view = next;
    change({ type: "table", table: view });
    show();
  }

  function followModerator(isHere: boolean) {
    isModeratorHere = isHere;
    show();
  }

  function take(message: ChatModeratorMessage) {
    if (message.type === "chats") change({ type: "told", messages: message.messages });
    else change({ type: "message", message: message.message });
  }

  function isOpen(to: ChatPartner) {
    return get(chats).own.some(({ partner, lock }) => partner === to && lock === undefined);
  }

  function write(to: ChatPartner, typed: string) {
    const text = chatText(typed);
    if (text === undefined || view === undefined || !isOpen(to)) return;
    const { ownSeat, seats } = view;
    const senderName = seats.find(({ id }) => id === ownSeat)?.playerName;
    send({ id: crypto.randomUUID(), from: ownSeat, to, senderName, text });
  }

  function writeAgain(id: MessageId) {
    const message = known.messages.find((other) => other.id === id);
    if (message?.delivery !== "failed" || !isOpen(message.to)) return;
    send(message);
  }

  /** Shows the message at once; the Moderator's browser confirms it by sending it back. */
  function send(message: ChatMessage) {
    const { id, to, text } = message;
    change({ type: "message", message: { ...message, delivery: "underWay" } });
    if (goesToModerator(to)) say({ type: "chat", id, to, text });
    clock.after(DELIVERY_LIMIT_MS, () => change({ type: "failed", ids: [id] }));
  }

  function markRead(partner: ChatPartner) {
    change({ type: "read", partner });
  }

  function forget() {
    known = noChats;
    view = undefined;
    storage.forgetChats();
    show();
  }

  return { chats, write, writeAgain, markRead, followTable, followModerator, take, forget };
}
