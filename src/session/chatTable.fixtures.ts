// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { ChatPartner } from "../chat/chats";
import type { ChatSettings } from "../content/chatSettings";
import { act, type Person, type tableOf } from "./mediaTable.fixtures";
import { writeMessage, type ModeratorMessage, type PlayerMessage } from "./messages";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerStorage } from "./playerStorage";
import { everythingDelivered, helloOf } from "./sessions.fixtures";

export async function write(person: Person, ...texts: string[]) {
  await writeTo(person, "table", ...texts);
}

export async function writeTo(person: Person, partner: ChatPartner, ...texts: string[]) {
  texts.forEach((text) => person.write(partner, text));
  await everythingDelivered();
}

export function chatOf(person: Person, partner: ChatPartner) {
  return get(person.chats).own.find((chat) => chat.partner === partner)!;
}

export function publicChatOf(person: Person) {
  return chatOf(person, "table");
}

export async function setChats(moderator: ModeratorSession, changed: Partial<ChatSettings>) {
  const { chatSettings } = get(moderator.game);
  const settings = { ...chatSettings, ...changed };
  await act(moderator, { type: "changeChatSettings", settings });
}

/** Each message as "sender: text", the Moderator's without a name. */
export function linesOf(person: Person, partner: ChatPartner = "table") {
  const { messages } = chatOf(person, partner);
  return messages.map(({ senderName, text }) => `${senderName ?? ""}: ${text}`);
}

/** The Chats that a Player's browser keeps for the Seat it has now. */
export function keptChatsOf(storage: PlayerStorage) {
  const proof = storage.seat()?.proof;
  return proof === undefined ? undefined : storage.chatsOf(proof).read();
}

/** The browser of a Player that says and hears whatever the test wants. */
export async function changedPage({ room }: Awaited<ReturnType<typeof tableOf>>, name: string) {
  const link = await room.join().connect();
  const received: ModeratorMessage[] = [];
  link.onMessage((text) => received.push(JSON.parse(text) as ModeratorMessage));
  link.send(helloOf(name));
  await everythingDelivered();
  const say = async (message: PlayerMessage) => {
    const text = writeMessage(message);
    link.send(text);
    await everythingDelivered();
  };
  return { received, say };
}

/** Each own message as "text: how far it has come". */
export function deliveryOf(person: Person, partner: ChatPartner = "table") {
  return chatOf(person, partner).messages.map(
    ({ text, delivery }) => `${text}: ${delivery ?? "arrived"}`,
  );
}
