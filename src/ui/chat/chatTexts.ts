// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatLock } from "../../chat/chatRules";
import type { ChatPartner } from "../../chat/chats";
import type { ChatSettings } from "../../content/chatSettings";
import type { Language } from "../../language";
import type { Texts } from "../texts";

export const chatTexts = {
  chats: { de: "Chats", en: "Chats" },
  publicChat: { de: "Öffentlicher Chat", en: "Public Chat" },
  moderatorChat: { de: "Chat mit der Spielleitung", en: "Moderator Chat" },
  write: { de: "Schreiben", en: "Write" },
  message: { de: "Nachricht", en: "Message" },
  send: { de: "Senden", en: "Send" },
  unread: { de: (count: number) => `${count} neu`, en: (count: number) => `${count} new` },
  notDelivered: { de: "Nicht zugestellt", en: "Not delivered" },
  sendAgain: { de: "Erneut senden", en: "Send again" },
} satisfies Texts;

/** Which rule holds for the Public Chat, for a Player to read. */
export const publicRuleTexts: Record<ChatSettings["public"], Record<Language, string>> = {
  none: { de: "Öffentlicher Chat: aus", en: "Public Chat: off" },
  byDay: { de: "Öffentlicher Chat: nur am Tag offen", en: "Public Chat: open by day only" },
  always: { de: "Öffentlicher Chat: immer offen", en: "Public Chat: always open" },
};

export const moderatorRuleTexts: Record<ChatSettings["moderator"], Record<Language, string>> = {
  none: { de: "Chat mit der Spielleitung: aus", en: "Moderator Chat: off" },
  always: { de: "Chat mit der Spielleitung: immer offen", en: "Moderator Chat: always open" },
};

/** Why nobody can write now, in the words for the Public Chat. */
const lockTexts: Record<ChatLock, Record<Language, string>> = {
  off: {
    de: "Der öffentliche Chat ist ausgeschaltet.",
    en: "The Public Chat is turned off.",
  },
  night: {
    de: "Der öffentliche Chat ist nachts geschlossen.",
    en: "The Public Chat is closed at night.",
  },
  moderatorOffline: {
    de: "Solange die Spielleitung offline ist, kann hier niemand schreiben.",
    en: "Nobody can write here while the Moderator is offline.",
  },
};

const moderatorChatsOff: Record<Language, string> = {
  de: "Die Chats mit der Spielleitung sind ausgeschaltet.",
  en: "The Moderator Chats are turned off.",
};

export function lockTextOf(partner: ChatPartner, lock: ChatLock): Record<Language, string> {
  return partner !== "table" && lock === "off" ? moderatorChatsOff : lockTexts[lock];
}
