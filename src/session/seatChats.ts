// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatTable } from "../chat/chatRules";
import {
  chatsAfter, isBetweenPlayers, moderatedChats, noChats, withMessages, type ChatEvent,
  type ChatMessage, type ChatPartner, type Chats, type MessageId,
} from "../chat/chats";
import type { SeatProof } from "./gameStorage";
import type { PlayerStorage, StoredChats } from "./playerStorage";

/**
 * The Chats of the Seat at this page, which all tabs of the browser with this Seat share. The
 * browser stores the Player Chats and what was read in all Chats; of the messages that go through
 * the Moderator's browser each tab is told, one perhaps later than another.
 */
export interface SeatChats {
  /**
   * With all that the tabs have stored by now, and the same object until something changes. Without
   * a Seat there are none.
   */
  readonly now: () => Chats;
  /** Begins with what is stored for this Seat, which stands apart from that of all others. */
  readonly takeSeat: (proof: SeatProof) => void;
  /**
   * To be called on each new link. The first table that comes over it holds even if it is older
   * than what this browser knows by now, because then the Moderator's browser has lost the later
   * game.
   */
  readonly expectFirstTable: () => void;
  /**
   * Takes each table; a new game begins with empty Chats, and what was private to a Seat ends when
   * it goes to someone else. One that is older than what another tab knows deletes nothing.
   */
  readonly followTable: (table: ChatTable) => void;
  readonly change: (event: SeatChatsEvent) => void;
  /** Also for the other tabs with this Seat. */
  readonly forget: () => void;
  /** Nothing changes from then on. What is stored stays, for the next time the page is opened. */
  readonly close: () => void;
}

export type SeatChatsEvent =
  | Exclude<ChatEvent, { type: "table" | "copies" | "read" }>
  | Extract<ChatEvent, { type: "read" }> & {
    /** Whether this tab was told of all messages, which it is not while it lacks the Moderator. */
    readonly hasAll: boolean;
  };

export function openSeatChats(
  storage: Pick<PlayerStorage, "chatsOf">,
  /** Called after each change by this tab or by another one. */
  onChange: () => void,
): SeatChats {
  /** None before this page has a Seat. */
  let kept: StoredChats | undefined;
  let stopFollowing = () => {};
  let known = noChats;
  /** Of the last time that what is stored was taken over, to do so only once. */
  let takenOver: { readonly known: Chats; readonly stored: Chats } | undefined;
  /** What this tab knew and what was stored when the link opened, until the first table on it. */
  let knownBefore: readonly Chats[] = [];
  let isClosed = false;

  function now() {
    takeOverStored();
    return known;
  }

  function takeSeat(proof: SeatProof) {
    stopFollowing();
    kept = storage.chatsOf(proof);
    stopFollowing = kept.onChangedElsewhere(followOtherTabs);
    known = noChats;
  }

  function expectFirstTable() {
    const stored = kept?.read();
    knownBefore = stored === undefined ? [known] : [known, stored];
  }

  function takeOverStored() {
    const stored = kept?.read();
    const isTakenOver = known === takenOver?.known && stored === takenOver.stored;
    if (stored === undefined || isTakenOver) return;
    known = withStored(known, stored);
    takenOver = { known, stored };
  }

  function followOtherTabs() {
    takeOverStored();
    onChange();
  }

  function followTable(table: ChatTable) {
    const { gameNumber } = table;
    // what another tab has stored of the new game counts, so it is taken over before the table is
    if (gameNumber !== known.gameNumber) known = { ...noChats, gameNumber };
    takeOverStored();
    if (knownBefore.some((before) => isOlder(table, before))) goBackTo(table);
    knownBefore = [];
    // another tab may have heard of a later table already, whose Seats this one does not know
    if (table.seatingNumber >= known.seatingNumber) apply({ type: "table", table });
  }

  /** What is stored stays if another tab has gone back already. */
  function goBackTo(table: ChatTable) {
    known = chatsAfter(known, { type: "table", table });
    const stored = kept?.read();
    if (stored !== undefined && isOlder(known, stored)) {
      const next = toStore(known, stored);
      kept?.keep(next);
    }
  }

  function change(event: SeatChatsEvent) {
    const justRead = event.type === "read" && event.hasAll ? event.partner : undefined;
    apply(event, justRead);
  }

  function apply(event: ChatEvent, justRead?: ChatPartner) {
    if (isClosed) return;
    takeOverStored();
    const next = chatsAfter(known, event);
    if (next === known) return;
    known = next;
    store(justRead);
    onChange();
  }

  /** Not while this tab has yet to hear of a new game that another one knows already. */
  function store(justRead: ChatPartner | undefined) {
    const stored = kept?.read();
    if (stored !== undefined && stored.gameNumber > known.gameNumber) return;
    const next = toStore(known, stored, justRead);
    if (JSON.stringify(next) !== JSON.stringify(stored)) kept?.keep(next);
  }

  function forget() {
    known = noChats;
    kept?.forget();
  }

  function close() {
    isClosed = true;
    stopFollowing();
  }

  return { now, takeSeat, expectFirstTable, followTable, change, forget, close };
}

/** Whether the one belongs to an earlier game or an earlier seating than the other. */
function isOlder(
  one: Pick<Chats, "gameNumber" | "seatingNumber">,
  other: Pick<Chats, "gameNumber" | "seatingNumber">,
): boolean {
  if (one.gameNumber !== other.gameNumber) return one.gameNumber < other.gameNumber;
  return one.seatingNumber < other.seatingNumber;
}

/**
 * The Chats of this tab with all that the tabs of the same Seat have stored. What is stored holds
 * for everything that only the browser of the Player keeps. Chats of another game or of an older
 * table change nothing.
 */
function withStored(known: Chats, stored: Chats): Chats {
  const { gameNumber, seatingNumber, handOvers } = stored;
  if (gameNumber !== known.gameNumber || seatingNumber < known.seatingNumber) return known;
  const told = known.messages.filter((message) => !isBetweenPlayers(message));
  const messages = [...told, ...stored.messages];
  const lastRead = { ...stored.lastRead };
  for (const partner of moderatedChats) {
    const inChat = messagesWith(partner, messages);
    lastRead[partner] = laterOf(inChat, known.lastRead[partner], stored.lastRead[partner]);
  }
  return withMessages({ ...known, seatingNumber, handOvers, lastRead }, messages);
}

/**
 * What this tab stores of its Chats. Another tab may have read a message that this one was not told
 * of yet. That mark stays, unless this tab has just read the Chat while it had all messages.
 */
function toStore(known: Chats, stored: Chats | undefined, justRead?: ChatPartner): Chats {
  const messages = known.messages.filter(isBetweenPlayers);
  const lastRead = { ...known.lastRead };
  for (const partner of moderatedChats) {
    const inChat = messagesWith(partner, known.messages);
    const own = known.lastRead[partner];
    const other = stored?.gameNumber === known.gameNumber ? stored.lastRead[partner] : undefined;
    const isUntold = other !== undefined && !inChat.some(({ id }) => id === other);
    if (!isUntold) lastRead[partner] = laterOf(inChat, own, other);
    else if (partner !== justRead) lastRead[partner] = other;
  }
  return { ...known, messages, lastRead };
}

function messagesWith(told: ChatPartner, messages: readonly ChatMessage[]) {
  return messages.filter((message) => {
    const isPublic = message.to === "table";
    return told === "table" ? isPublic : !isPublic && !isBetweenPlayers(message);
  });
}

/** One that is no longer kept, or not told yet, counts as the earlier one. */
function laterOf(
  messages: readonly ChatMessage[], own: MessageId | undefined, other: MessageId | undefined,
): MessageId | undefined {
  const placeOf = (read?: MessageId) => messages.findIndex(({ id }) => id === read);
  return placeOf(own) > placeOf(other) ? own : other ?? own;
}
