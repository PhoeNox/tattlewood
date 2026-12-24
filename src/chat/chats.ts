// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PersonId } from "../table/person";
import type { Phase } from "../table/phase";
import type { ChatTable } from "./chatRules";

export type MessageId = string;

/** With whom a Chat is; the table stands for the Public Chat. */
export type ChatPartner = "table";

export interface ChatMessage {
  readonly id: MessageId;
  readonly from: PersonId;
  readonly to: ChatPartner;
  /**
   * As the Player was called then, whoever has the Seat now. Missing for the Moderator, whom each
   * page names in its own language.
   */
  readonly senderName?: string;
  readonly text: string;
  /** Only the one that counted when it was written. */
  readonly phase?: Phase;
}

/** The messages of one game that a browser has, the oldest first. */
export interface Chats {
  readonly gameNumber: number;
  readonly messages: readonly ChatMessage[];
}

export type ChatEvent =
  /** The table as it is now, perhaps in a new game. */
  | { readonly type: "table"; readonly table: ChatTable }
  | { readonly type: "message"; readonly message: ChatMessage }
  /** All that the Moderator's browser keeps for this page. */
  | { readonly type: "told"; readonly messages: readonly ChatMessage[] };

/** The storage of a browser is limited and holds the game as well. */
export const MOST_MESSAGES = 3_000;

/** Belongs to no game, so that the first one a page learns of counts as new. */
export const noChats: Chats = { gameNumber: 0, messages: [] };

/** Returns the same object when nothing has changed. */
export function chatsAfter(before: Chats, event: ChatEvent): Chats {
  switch (event.type) {
    case "table": return inGame(before, event.table.gameNumber);
    case "message": return withMessage(before, event.message);
    case "told": return { ...before, messages: event.messages };
  }
}

function inGame(before: Chats, gameNumber: number): Chats {
  return gameNumber === before.gameNumber ? before : { gameNumber, messages: [] };
}

/** The sender chooses the id, so a known one must not change what others have read. */
function withMessage(before: Chats, message: ChatMessage): Chats {
  if (before.messages.some(({ id }) => id === message.id)) return before;
  const messages = [...before.messages, message].slice(-MOST_MESSAGES);
  return { ...before, messages };
}
