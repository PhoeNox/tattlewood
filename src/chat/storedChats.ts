// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { theModerator } from "../table/person";
import {
  isBetweenPlayers, withMessages, type ChatMessage, type ChatPartner, type Chats, type MessageId,
} from "./chats";

/** The Chats that the Moderator's browser tells each tab of, one perhaps later than another. */
const toldChats: readonly ChatPartner[] = ["table", theModerator];

/**
 * The Chats of this tab with all that the tabs of the same Seat have stored. What is stored holds
 * for everything that only the browser of the Player keeps. Chats of another game or of an older
 * table change nothing.
 */
export function withStored(known: Chats, stored: Chats): Chats {
  const { gameNumber, seatingNumber, handOvers } = stored;
  if (gameNumber !== known.gameNumber || seatingNumber < known.seatingNumber) return known;
  const told = known.messages.filter((message) => !isBetweenPlayers(message));
  const messages = [...told, ...stored.messages];
  const lastRead = { ...stored.lastRead };
  for (const partner of toldChats) {
    const inChat = messagesWith(partner, messages);
    lastRead[partner] = laterOf(inChat, known.lastRead[partner], stored.lastRead[partner]);
  }
  return withMessages({ ...known, seatingNumber, handOvers, lastRead }, messages);
}

/**
 * What this tab stores of its Chats. Another tab may have read a message that this one was not told
 * of yet. That mark stays, unless this tab has just read the Chat while it had all messages.
 */
export function toStore(known: Chats, stored: Chats | undefined, justRead?: ChatPartner): Chats {
  const messages = known.messages.filter(isBetweenPlayers);
  const lastRead = { ...known.lastRead };
  for (const partner of toldChats) {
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
