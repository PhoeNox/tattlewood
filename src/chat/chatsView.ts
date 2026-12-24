// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { lockByRules, type ChatLock, type ChatTable } from "./chatRules";
import type { ChatMessage, ChatPartner, Chats } from "./chats";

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
}

/** Whom this page reaches now. */
export interface Reach {
  readonly moderator: boolean;
}

/** What a page knows before it is told anything. */
export const nothingOfChats: ChatsView = { own: [] };

export function chatsViewOf(
  { messages }: Chats, table: ChatTable, reach: Reach,
): ChatsView {
  const lock = lockByRules(table) ?? (reach.moderator ? undefined : "moderatorOffline");
  return { own: [{ partner: "table", messages, lock }] };
}
