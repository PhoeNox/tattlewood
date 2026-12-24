// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PersonId } from "../table/person";
import { lockByRules, type ChatLock, type ChatTable } from "./chatRules";
import type { ChatMessage, ChatPartner, Chats, MessageId } from "./chats";

/** What a page shows of the Chats. */
export interface ChatsView {
  /** Those in which this person writes; none before the page knows the table. */
  readonly own: readonly OwnChat[];
}

export interface OwnChat {
  readonly partner: ChatPartner;
  readonly messages: readonly ChatMessage[];
  /** Missing while this person can write. */
  readonly lock?: ChatLock;
  /** How many messages of others are newer than what this person has read. */
  readonly unread: number;
}

/** Whom this page reaches now. */
export interface Reach {
  readonly moderator: boolean;
}

/** What a page knows before it is told anything. */
export const nothingOfChats: ChatsView = { own: [] };

export function chatsViewOf(
  { messages, lastRead }: Chats, table: ChatTable, self: PersonId, reach: Reach,
): ChatsView {
  const lock = lockByRules(table) ?? (reach.moderator ? undefined : "moderatorOffline");
  const unread = unreadOf(messages, lastRead.table, self);
  return { own: [{ partner: "table", messages, lock, unread }] };
}

/** All of them count if the one read last is no longer kept, because the oldest are dropped. */
function unreadOf(
  messages: readonly ChatMessage[], lastRead: MessageId | undefined, self: PersonId,
): number {
  const newer = messages.slice(messages.findIndex(({ id }) => id === lastRead) + 1);
  return newer.filter(({ from }) => from !== self).length;
}
