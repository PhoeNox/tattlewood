// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord, parseJson } from "../json";
import { isMessageId, type MessageId } from "./chats";
import { chatText } from "./chatText";

/** What two Players send each other for their Player Chat; the connection tells who sent it. */
export type DirectMessage =
  | {
    readonly type: "message";
    readonly id: MessageId;
    /** The game it was written in; one of the two may hear of a new game before the other. */
    readonly gameNumber: number;
    readonly text: string;
    /** Whether the sender's page sends the Moderator a copy once the message has arrived. */
    readonly readAlong: boolean;
  }
  /** Confirms that the message with this id has arrived. */
  | { readonly type: "taken"; readonly id: MessageId };

export function writeDirectMessage(message: DirectMessage): string {
  return JSON.stringify(message);
}

/** Undefined for whatever no honest page would send. */
export function readDirectMessage(received: string): DirectMessage | undefined {
  const message = parseJson(received);
  if (!isRecord(message) || !isMessageId(message.id)) return undefined;
  const { type, id, gameNumber, text: typed, readAlong } = message;
  if (type === "taken") return { type, id };
  const text = typeof typed === "string" ? chatText(typed) : undefined;
  if (type !== "message" || typeof gameNumber !== "number" || text === undefined) return undefined;
  if (typeof readAlong !== "boolean") return undefined;
  return { type, id, gameNumber, text, readAlong };
}
