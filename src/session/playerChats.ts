// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatTable } from "../chat/chatRules";
import { chatsAfter, noChats, type ChatEvent, type ChatPartner } from "../chat/chats";
import { chatsViewOf, nothingOfChats } from "../chat/chatsView";
import type { ChatControls } from "./chatControls";
import type { ChatModeratorMessage, PlayerMessage } from "./messages";
import { writable } from "./readable";

/** The Chats of the Player at this page. */
export interface PlayerChats extends ChatControls {
  /** Takes the table of each view; a new game, also after a return, begins with empty Chats. */
  readonly followTable: (table: ChatTable) => void;
  readonly followModerator: (isHere: boolean) => void;
  readonly take: (message: ChatModeratorMessage) => void;
  /** For a Seat that was deleted or handed to someone else, and for a closed Room. */
  readonly forget: () => void;
}

export function openPlayerChats(say: (message: PlayerMessage) => void): PlayerChats {
  let known = noChats;
  let table: ChatTable | undefined;
  let isModeratorHere = false;
  const chats = writable(nothingOfChats);

  function show() {
    const view = table === undefined
      ? nothingOfChats
      : chatsViewOf(known, table, { moderator: isModeratorHere });
    chats.set(view);
  }

  function change(event: ChatEvent) {
    known = chatsAfter(known, event);
    show();
  }

  function followTable(next: ChatTable) {
    table = next;
    change({ type: "table", table });
  }

  function followModerator(isHere: boolean) {
    isModeratorHere = isHere;
    show();
  }

  function take(message: ChatModeratorMessage) {
    if (message.type === "chats") change({ type: "told", messages: message.messages });
    else change({ type: "message", message: message.message });
  }

  /** The Moderator's browser checks the text and sends the message back, which shows it here. */
  function write(to: ChatPartner, text: string) {
    const id = crypto.randomUUID();
    say({ type: "chat", id, to, text });
  }

  function forget() {
    known = noChats;
    table = undefined;
    show();
  }

  return { chats, write, followTable, followModerator, take, forget };
}
