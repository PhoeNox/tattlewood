// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatId } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import type { Phase } from "../table/phase";
import type { ChatTable } from "./chatRules";

export type MessageId = string;

/** As crypto.randomUUID() writes it. */
const randomId = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

/** For an id that another page has chosen. */
export function isMessageId(id: unknown): id is MessageId {
  return typeof id === "string" && randomId.test(id);
}

/** With whom a Chat is: a person, or "table", which stands for the Public Chat. */
export type ChatPartner = PersonId;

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
  /** Only the one that counted when it arrived. */
  readonly phase?: Phase;
  /**
   * Only between two Players: whether the Moderator reads it, as the settings were when it was
   * written.
   */
  readonly readAlong?: boolean;
  /**
   * At the sender's page, only between two Players: whether everyone was to see who writes to whom
   * when it was written.
   */
  readonly mayBeNoticed?: boolean;
  /** At the sender's page: the Moderator has yet to take their copy of it. */
  readonly copyDue?: boolean;
  /** At the Moderator's browser: a copy of what two Players have written to each other. */
  readonly isCopy?: boolean;
  /**
   * When the confirmation came, by the system clock of the browser that keeps the message, because
   * a steady one stands still while the computer sleeps. Only at a message that is copied to the
   * Moderator, to put the copies of the two in order; it is never shown.
   */
  readonly confirmedAt?: number;
  /** Missing once it has arrived; "failed" for one that no confirmation came for. */
  readonly delivery?: "underWay" | "failed";
}

/** That one Player has written to another, without anything of what was written. */
export interface Envelope {
  readonly from: SeatId;
  readonly to: SeatId;
}

/** The messages of one game that a browser has, the oldest first. */
export interface Chats {
  readonly gameNumber: number;
  /** Of the newest table seen, so that an older one can be told from it. */
  readonly seatingNumber: number;
  /** Of each Seat the hand-overs seen last. */
  readonly handOvers: Readonly<Record<SeatId, number>>;
  readonly messages: readonly ChatMessage[];
  /** For each Chat the newest message that was there when it was last looked at. */
  readonly lastRead: Partial<Record<ChatPartner, MessageId>>;
}

/** Whether the one belongs to an earlier game or an earlier seating than the other. */
export function isOlder(
  one: Pick<Chats, "gameNumber" | "seatingNumber">,
  other: Pick<Chats, "gameNumber" | "seatingNumber">,
): boolean {
  if (one.gameNumber !== other.gameNumber) return one.gameNumber < other.gameNumber;
  return one.seatingNumber < other.seatingNumber;
}

/** Whether the message is in the Chat that this person has with the partner. */
export function isInChat(
  { from, to }: ChatMessage, person: PersonId, partner: ChatPartner,
): boolean {
  if (partner === "table") return to === "table";
  return (from === person && to === partner) || (from === partner && to === person);
}

/** The Chats of a Player that go through the Moderator's browser, which keeps them. */
export const moderatedChats: readonly ChatPartner[] = ["table", theModerator];

/** Whether the Moderator's browser keeps the messages to this partner, as seen by a Player. */
export function goesToModerator(to: unknown): to is "table" | "moderator" {
  return moderatedChats.some((partner) => partner === to);
}

/** Whether it is one of a Player Chat, which does not go through the Moderator's browser. */
export function isBetweenPlayers({ from, to }: Pick<ChatMessage, "from" | "to">): boolean {
  return from !== theModerator && !goesToModerator(to);
}

/** Two Chats may each hold a message with the same id. */
export function messageIn(
  messages: readonly ChatMessage[], person: PersonId, partner: ChatPartner, id: MessageId,
): ChatMessage | undefined {
  return messages.find((message) => message.id === id && isInChat(message, person, partner));
}

export type ChatEvent =
  /**
   * The table as it is now, perhaps in a new game or with a Seat handed over or deleted. Whether it
   * is older than the one seen last is not asked here.
   */
  | { readonly type: "table"; readonly table: ChatTable }
  /**
   * One that its sender has sent before in the same Chat takes its place. With the id of another
   * one in this Chat, or with another text than has arrived, it changes nothing.
   */
  | { readonly type: "message"; readonly message: ChatMessage }
  /** All that the Moderator's browser keeps for this page, so nothing between two Players. */
  | { readonly type: "told"; readonly messages: readonly ChatMessage[] }
  /**
   * The other Player has confirmed the message, in this Phase and at this time; nothing changes if
   * it had arrived before.
   */
  | {
    readonly type: "delivered";
    readonly id: MessageId;
    readonly phase?: Phase;
    readonly confirmedAt: number;
  }
  /** The Moderator has taken the copies of these. */
  | { readonly type: "copied"; readonly ids: readonly MessageId[] }
  /**
   * Those that the Moderator's browser does not yet have from their sender to their receiver; a
   * Player must not keep another one from being read by using its id first.
   */
  | { readonly type: "copies"; readonly messages: readonly ChatMessage[] }
  /** No confirmation has come in time for those of them that are still under way. */
  | { readonly type: "failed"; readonly ids: readonly MessageId[] }
  | { readonly type: "read"; readonly self: PersonId; readonly partner: ChatPartner };

/** The storage of a browser is limited and holds the game as well. */
export const MOST_MESSAGES = 3_000;

/** Belongs to no game, so that the first one a page learns of counts as new. */
export const noChats: Chats = {
  gameNumber: 0, seatingNumber: 0, handOvers: {}, messages: [], lastRead: {},
};

/** Returns the same object when nothing has changed. */
export function chatsAfter(before: Chats, event: ChatEvent): Chats {
  switch (event.type) {
    case "table": return atTable(before, event.table);
    case "message": return withMessage(before, event.message);
    case "told": return withTold(before, event.messages);
    case "delivered": return withDelivered(before, event);
    case "failed": return withFailed(before, event.ids);
    case "copied": return withCopied(before, event.ids);
    case "copies": return withCopies(before, event.messages);
    case "read": return withRead(before, event.self, event.partner);
  }
}

function atTable(before: Chats, { gameNumber, seatingNumber, seats }: ChatTable): Chats {
  const inGame = gameNumber === before.gameNumber ? before : { ...noChats, gameNumber };
  const handOvers = Object.fromEntries(seats.map((seat) => [seat.id, seat.handOvers]));
  const next = withHandOvers(inGame, handOvers);
  return next.seatingNumber === seatingNumber ? next : { ...next, seatingNumber };
}

/**
 * Drops what was private to whoever has left their Seat since it was seen last. The Public Chat
 * stays complete.
 */
function withHandOvers(before: Chats, handOvers: Chats["handOvers"]): Chats {
  const isUnchanged = Object.keys(before.handOvers).length === Object.keys(handOvers).length
    && Object.entries(handOvers).every(([seat, count]) => before.handOvers[seat] === count);
  if (isUnchanged) return before;
  const hasLeft = (person: PersonId) =>
    person in before.handOvers && before.handOvers[person] !== handOvers[person];
  const messages = before.messages.filter(
    ({ from, to }) => to === "table" || !(hasLeft(from) || hasLeft(to)),
  );
  const keptLastRead = Object.entries(before.lastRead).filter(([partner]) => !hasLeft(partner));
  const lastRead = Object.fromEntries(keptLastRead);
  return { ...before, handOvers, messages, lastRead };
}

/**
 * The sender chooses the id, so one of another sender must not change what others have read, and
 * one of another Chat says nothing about this one.
 */
function withMessage(before: Chats, message: ChatMessage): Chats {
  const known = messageIn(before.messages, message.from, message.to, message.id);
  if (known === undefined) return withMessages(before, [...before.messages, message]);
  if (known.from !== message.from) return before;
  if (known.delivery === undefined && known.text !== message.text) return before;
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
  const untold = before.messages.filter((message) => {
    const { id, from, to, delivery } = message;
    const isUnsent = delivery !== undefined && messageIn(told, from, to, id) === undefined;
    return isUnsent || isBetweenPlayers(message);
  });
  return withMessages(before, [...told, ...untold]);
}

/** To the end, because messages stand in the order in which they have arrived. */
function withDelivered(
  before: Chats, { id, phase, confirmedAt }: Extract<ChatEvent, { type: "delivered" }>,
): Chats {
  const arriving = before.messages.find((message) =>
    message.id === id && message.delivery !== undefined);
  if (arriving === undefined) return before;
  const others = before.messages.filter((message) => message !== arriving);
  const due = { copyDue: true, confirmedAt };
  const arrived = { ...arriving, delivery: undefined, phase, ...(arriving.readAlong && due) };
  return withMessages(before, [...others, arrived]);
}

function withCopied(before: Chats, ids: readonly MessageId[]): Chats {
  const isCopied = ({ id, copyDue }: ChatMessage) => copyDue === true && ids.includes(id);
  if (!before.messages.some(isCopied)) return before;
  const messages = before.messages.map((message) =>
    isCopied(message) ? { ...message, copyDue: undefined } : message);
  return { ...before, messages };
}

function withCopies(before: Chats, copies: readonly ChatMessage[]): Chats {
  const keyOf = ({ id, from, to }: ChatMessage) => `${id} ${from} ${to}`;
  const kept = new Set(before.messages.map(keyOf));
  const batch = new Map(copies.map((copy) => [keyOf(copy), copy]));
  const added = [...batch.values()]
    .filter((copy) => !kept.has(keyOf(copy)))
    .map((copy) => ({ ...copy, isCopy: true }));
  if (added.length === 0) return before;
  return withMessages(before, [...before.messages, ...added]);
}

export function withMessages(before: Chats, messages: readonly ChatMessage[]): Chats {
  return { ...before, messages: withinLimit(messages) };
}

/**
 * The Player Chats that a Player's browser keeps count apart from what the Moderator's browser
 * tells it, so that neither pushes out the other.
 */
function withinLimit(messages: readonly ChatMessage[]): readonly ChatMessage[] {
  if (messages.length <= MOST_MESSAGES) return messages;
  const isOfPlayers = (message: ChatMessage) => isBetweenPlayers(message) && !message.isCopy;
  const ofPlayers = messages.filter(isOfPlayers);
  const others = messages.filter((message) => !isOfPlayers(message));
  const kept = new Set([ofPlayers, others].flatMap(latestOf));
  return messages.filter((message) => kept.has(message));
}

/**
 * Drops what arrived first of what is too much, but all copies before any other message, so that no
 * number of copies pushes out what was written to the Moderator or the table.
 */
function latestOf(messages: readonly ChatMessage[]): readonly ChatMessage[] {
  const excess = messages.length - MOST_MESSAGES;
  if (excess <= 0) return messages;
  const copies = messages.filter(({ isCopy }) => isCopy);
  const dropped = surplusCopies(copies, excess);
  const left = messages.filter((message) => !dropped.has(message));
  return left.slice(-MOST_MESSAGES);
}

/**
 * Each time the oldest of the Seat that has sent the most, so that a changed page pushes out only
 * its own ones.
 */
function surplusCopies(copies: readonly ChatMessage[], excess: number): ReadonlySet<ChatMessage> {
  const senders = [...new Set(copies.map(({ from }) => from))];
  const kept = senders.map((sender) => copies.filter(({ from }) => from === sender));
  const dropped = new Set<ChatMessage>();
  while (dropped.size < Math.min(excess, copies.length)) {
    const most = kept.reduce((longest, other) => other.length > longest.length ? other : longest);
    dropped.add(most.shift()!);
  }
  return dropped;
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

/**
 * Not one that has not arrived, which a reload may take away. In a Chat of two the newest of the
 * other one, because the own ones are never unread.
 */
function withRead(before: Chats, self: PersonId, partner: ChatPartner): Chats {
  const newest = before.messages.findLast((message) => {
    const isFromThem = partner === "table" || message.from === partner;
    return isFromThem && isInChat(message, self, partner) && message.delivery === undefined;
  });
  if (newest === undefined || newest.id === before.lastRead[partner]) return before;
  const lastRead = { ...before.lastRead, [partner]: newest.id };
  return { ...before, lastRead };
}
