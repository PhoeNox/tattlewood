// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatLock } from "../../chat/chatRules";
import type { Language } from "../../language";
import type { Texts } from "../texts";

export const chatTexts = {
  publicChat: { de: "Öffentlicher Chat", en: "Public Chat" },
  message: { de: "Nachricht", en: "Message" },
  send: { de: "Senden", en: "Send" },
  unread: { de: (count: number) => `${count} neu`, en: (count: number) => `${count} new` },
  notDelivered: { de: "Nicht zugestellt", en: "Not delivered" },
  sendAgain: { de: "Erneut senden", en: "Send again" },
} satisfies Texts;

/** Why nobody can write in the Public Chat now. */
export const publicChatLockTexts: Record<ChatLock, Record<Language, string>> = {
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
