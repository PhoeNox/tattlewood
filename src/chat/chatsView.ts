// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { theModerator, type PersonId } from "../table/person";
import { lockByRules, type ChatLock, type ChatTable } from "./chatRules";
import { isInChat, type ChatMessage, type ChatPartner, type Chats } from "./chats";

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

/**
 * Whether the list shows the Chat. One that is only closed for a while stays, so that the list does
 * not change with each Phase.
 */
export function isListed({ messages, lock }: OwnChat): boolean {
  return lock !== "off" || messages.length > 0;
}

/** Whom this page reaches now. */
export interface Reach {
  readonly moderator: boolean;
}

/** What a page knows before it is told anything. */
export const nothingOfChats: ChatsView = { own: [] };

export function chatsViewOf(
  chats: Chats, table: ChatTable, self: PersonId, reach: Reach,
): ChatsView {
  const own = partnersOf(table, self).map((partner): OwnChat => {
    const lock = lockByRules(table, self, partner)
      ?? (reach.moderator ? undefined : "moderatorOffline");
    const messages = chats.messages.filter((message) => isInChat(message, self, partner));
    const unread = unreadOf(chats, self, partner);
    return { partner, messages, lock, unread };
  });
  return { own };
}

/** Everyone writes to the table, the Moderator also to each Seat and a Player to the Moderator. */
function partnersOf({ seats }: ChatTable, self: PersonId): readonly ChatPartner[] {
  const others = self === theModerator ? seats.map(({ id }) => id) : [theModerator];
  return ["table", ...others];
}

/** All of them count if the one read last is no longer kept, because the oldest are dropped. */
function unreadOf(
  { messages, lastRead }: Chats, self: PersonId, partner: ChatPartner,
): number {
  const newer = messages.slice(messages.findIndex(({ id }) => id === lastRead[partner]) + 1);
  const unread = newer.filter(
    (message) => message.from !== self && isInChat(message, self, partner),
  );
  return unread.length;
}
