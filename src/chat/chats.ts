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
  /** Only the one that counted when the Moderator's browser got it. */
  readonly phase?: Phase;
  /** Missing once it has arrived; "failed" for one that no confirmation came for. */
  readonly delivery?: "underWay" | "failed";
}

/** The messages of one game that a browser has, the oldest first. */
export interface Chats {
  readonly gameNumber: number;
  readonly messages: readonly ChatMessage[];
  /** For each Chat the newest message that was there when it was last looked at. */
  readonly lastRead: Partial<Record<ChatPartner, MessageId>>;
}

export type ChatEvent =
  /** The table as it is now, perhaps in a new game. */
  | { readonly type: "table"; readonly table: ChatTable }
  /** A known id of the same sender takes its place, one of another sender changes nothing. */
  | { readonly type: "message"; readonly message: ChatMessage }
  /** All that the Moderator's browser keeps for this page. */
  | { readonly type: "told"; readonly messages: readonly ChatMessage[] }
  /** No confirmation has come in time for those of them that are still under way. */
  | { readonly type: "failed"; readonly ids: readonly MessageId[] }
  | { readonly type: "read"; readonly partner: ChatPartner };

/** The storage of a browser is limited and holds the game as well. */
export const MOST_MESSAGES = 3_000;

/** Belongs to no game, so that the first one a page learns of counts as new. */
export const noChats: Chats = { gameNumber: 0, messages: [], lastRead: {} };

/** Returns the same object when nothing has changed. */
export function chatsAfter(before: Chats, event: ChatEvent): Chats {
  switch (event.type) {
    case "table": return inGame(before, event.table.gameNumber);
    case "message": return withMessage(before, event.message);
    case "told": return withTold(before, event.messages);
    case "failed": return withFailed(before, event.ids);
    case "read": return withRead(before, event.partner);
  }
}

function inGame(before: Chats, gameNumber: number): Chats {
  return gameNumber === before.gameNumber ? before : { ...noChats, gameNumber };
}

/** The sender chooses the id, so one of another sender must not change what others have read. */
function withMessage(before: Chats, message: ChatMessage): Chats {
  const known = before.messages.find(({ id }) => id === message.id);
  if (known === undefined) return withMessages(before, [...before.messages, message]);
  if (known.from !== message.from) return before;
  const hasArrived = known.delivery !== undefined && message.delivery === undefined;
  if (hasArrived) {
    // to the end, where the Moderator's browser put it
    const others = before.messages.filter((other) => other !== known);
    return withMessages(before, [...others, message]);
  }
  const messages = before.messages.map((other) => other === known ? message : other);
  return withMessages(before, messages);
}

function withTold(before: Chats, told: readonly ChatMessage[]): Chats {
  const toldIds = new Set(told.map(({ id }) => id));
  const stillUnsent = before.messages.filter(
    ({ id, delivery }) => delivery !== undefined && !toldIds.has(id),
  );
  return withMessages(before, [...told, ...stillUnsent]);
}

function withMessages(before: Chats, messages: readonly ChatMessage[]): Chats {
  return { ...before, messages: messages.slice(-MOST_MESSAGES) };
}

function withFailed(before: Chats, ids: readonly MessageId[]): Chats {
  const failing = before.messages.filter(
    ({ id, delivery }) => delivery === "underWay" && ids.includes(id),
  );
  if (failing.length === 0) return before;
  const messages = before.messages.map((message) =>
    failing.includes(message) ? { ...message, delivery: "failed" as const } : message);
  return { ...before, messages };
}

/** Not one that has not arrived, which a reload may take away. */
function withRead(before: Chats, partner: ChatPartner): Chats {
  const newest = before.messages.findLast(
    ({ to, delivery }) => to === partner && delivery === undefined,
  );
  if (newest === undefined || newest.id === before.lastRead[partner]) return before;
  const lastRead = { ...before.lastRead, [partner]: newest.id };
  return { ...before, lastRead };
}
