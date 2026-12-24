// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { theModerator, type PersonId } from "../table/person";
import { lockByRules, type ChatLock, type ChatTable } from "./chatRules";
import {
  isBetweenPlayers, isInChat, type ChatMessage, type ChatPartner, type Chats,
} from "./chats";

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
  const isClosedForLong = lock === "off" || lock === "notNeighbours";
  return !isClosedForLong || messages.length > 0;
}

/** Whom this page reaches now. */
export interface Reach {
  readonly moderator: boolean;
  /** Only a page that does has direct connections; there is one for each Seat at most. */
  readonly takesPart: boolean;
  /** The other people who take part, whether or not they are connected. */
  readonly present: readonly PersonId[];
  /** Whom this page can send something directly. */
  readonly connected: readonly PersonId[];
}

/** The Moderator's own page, through which all their Chats go. */
export const reachOfModerator: Reach = {
  moderator: true, takesPart: true, present: [], connected: [],
};

/** What a page knows before it is told anything. */
export const nothingOfChats: ChatsView = { own: [] };

export function chatsViewOf(
  chats: Chats, table: ChatTable, self: PersonId, reach: Reach,
): ChatsView {
  const own = partnersOf(table, self).map((partner): OwnChat => {
    const lock = lockByRules(table, self, partner) ?? lockByReach(reach, self, partner);
    const messages = chats.messages.filter((message) => isInChat(message, self, partner));
    const unread = unreadOf(chats, self, partner);
    return { partner, messages, lock, unread };
  });
  return { own };
}

function lockByReach(reach: Reach, self: PersonId, partner: ChatPartner): ChatLock | undefined {
  if (!isBetweenPlayers({ from: self, to: partner })) {
    return reach.moderator ? undefined : "moderatorOffline";
  }
  if (!reach.takesPart) return "otherPage";
  if (!reach.present.includes(partner)) return "playerOffline";
  return reach.connected.includes(partner) ? undefined : "noDirectConnection";
}

/** Everyone writes to the table, to the Moderator and to each Seat. */
function partnersOf({ seats }: ChatTable, self: PersonId): readonly ChatPartner[] {
  const people = [theModerator, ...seats.map(({ id }) => id)];
  return ["table", ...people.filter((person) => person !== self)];
}

/** All of them count if the one read last is no longer kept, because the oldest are dropped. */
function unreadOf(
  { messages, lastRead }: Chats, self: PersonId, partner: ChatPartner,
): number {
  const inChat = messages.filter((message) => isInChat(message, self, partner));
  const newer = inChat.slice(inChat.findIndex(({ id }) => id === lastRead[partner]) + 1);
  return newer.filter(({ from }) => from !== self).length;
}
