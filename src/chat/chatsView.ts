// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatId } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import { lockByRules, type ChatLock, type ChatTable } from "./chatRules";
import {
  isBetweenPlayers, isInChat, type ChatMessage, type ChatPartner, type Chats, type MessageId,
} from "./chats";

/** What a page shows of the Chats. */
export interface ChatsView {
  /** Those in which this person writes; none before the page knows the table. */
  readonly own: readonly OwnChat[];
  /** Only for the Moderator: the Player Chats of which they have copies. */
  readonly readAlong: readonly ReadAlongChat[];
}

export interface ReadAlongChat {
  /** In the order of the circle. */
  readonly between: readonly [SeatId, SeatId];
  readonly messages: readonly ChatMessage[];
}

export interface OwnChat {
  readonly partner: ChatPartner;
  readonly messages: readonly ChatMessage[];
  /** Missing while this person can write. */
  readonly lock?: ChatLock;
  /** How many messages of others are newer than what this person has read. */
  readonly unread: number;
  /**
   * Only in a Player Chat as one of its two sees it: whether the Moderator reads what is written
   * in it now.
   */
  readonly readAlong?: boolean;
  /** Whether what they read of it reaches them only once they are back. */
  readonly copiesWait?: boolean;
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
export const nothingOfChats: ChatsView = { own: [], readAlong: [] };

export function chatsViewOf(
  chats: Chats, table: ChatTable, self: PersonId, reach: Reach,
): ChatsView {
  const own = partnersOf(table, self).map((partner): OwnChat => {
    const lock = lockByRules(table, self, partner) ?? lockByReach(reach, self, partner);
    const messages = chats.messages.filter((message) => isInChat(message, self, partner));
    const unread = unreadOf(messages, chats.lastRead[partner], self);
    const chat: OwnChat = { partner, messages, lock, unread };
    if (!isBetweenPlayers({ from: self, to: partner })) return chat;
    return { ...chat, ...readingAlong(table, reach, messages) };
  });
  const readAlong = self === theModerator ? readAlongOf(chats, table) : [];
  return { own, readAlong };
}

function readAlongOf({ messages }: Chats, { seats }: ChatTable): readonly ReadAlongChat[] {
  const circle = seats.map(({ id }) => id);
  return circle.flatMap((first, place) => circle.slice(place + 1).flatMap((second) => {
    const copies = messages.filter((message) => isInChat(message, first, second));
    if (copies.length === 0) return [];
    const between = [first, second] as const;
    return [{ between, messages: byConfirmation(copies) }];
  }));
}

/**
 * The copies of one sender arrive all at once, so after an absence of the Moderator only the times
 * of the confirmations tell how they answer those of the other one. Those of one sender stay as
 * they arrived: none counts as earlier than the one before it.
 */
function byConfirmation(copies: readonly ChatMessage[]): readonly ChatMessage[] {
  const latest = new Map<PersonId, number>();
  const timed = copies.map((copy) => {
    const time = Math.max(copy.confirmedAt!, latest.get(copy.from) ?? 0);
    latest.set(copy.from, time);
    return { copy, time };
  });
  const sorted = timed.toSorted((one, other) => one.time - other.time);
  return sorted.map(({ copy }) => copy);
}

/** While the Moderator is offline, the settings last known hold. */
function readingAlong(
  { chatSettings }: ChatTable, reach: Reach, messages: readonly ChatMessage[],
): Pick<OwnChat, "readAlong" | "copiesWait"> {
  const readAlong = chatSettings.players.readBy === "moderatorToo";
  const hasCopies = readAlong || messages.some(({ copyDue }) => copyDue);
  return { readAlong, copiesWait: !reach.moderator && hasCopies };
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
  inChat: readonly ChatMessage[], lastRead: MessageId | undefined, self: PersonId,
): number {
  const newer = inChat.slice(inChat.findIndex(({ id }) => id === lastRead) + 1);
  return newer.filter(({ from }) => from !== self).length;
}
