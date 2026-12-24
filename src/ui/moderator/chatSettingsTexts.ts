// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatSettings } from "../../content/chatSettings";
import type { Language } from "../../language";
import type { Texts } from "../texts";

export const chatSettingsTexts = {
  heading: { de: "Chats", en: "Chats" },
  publicChat: { de: "Öffentlicher Chat", en: "Public Chat" },
  moderatorChats: { de: "Chats mit der Spielleitung", en: "Moderator Chats" },
} satisfies Texts;

export const publicChoiceTexts: Record<ChatSettings["public"], Record<Language, string>> = {
  none: { de: "Aus", en: "Off" },
  byDay: { de: "Nur am Tag", en: "By day only" },
  always: { de: "Immer", en: "Always" },
};

export const moderatorChoiceTexts: Record<ChatSettings["moderator"], Record<Language, string>> = {
  none: { de: "Aus", en: "Off" },
  always: { de: "An", en: "On" },
};
