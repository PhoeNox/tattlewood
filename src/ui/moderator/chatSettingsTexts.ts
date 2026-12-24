// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatSettings, PlayerChatSettings } from "../../content/chatSettings";
import type { Language } from "../../language";
import type { Texts } from "../texts";

export const chatSettingsTexts = {
  heading: { de: "Chats", en: "Chats" },
  publicChat: { de: "Öffentlicher Chat", en: "Public Chat" },
  moderatorChats: { de: "Chats mit der Spielleitung", en: "Moderator Chats" },
  playerChats: { de: "Chats zwischen Mitspielenden", en: "Player Chats" },
  playerChatsOpen: {
    de: "Chats zwischen Mitspielenden sind offen", en: "Player Chats are open",
  },
  playerChatsReadBy: {
    de: "Chats zwischen Mitspielenden mitlesen", en: "Moderator reads Player Chats",
  },
  playerChatsNoticedBy: {
    de: "Alle sehen, wer wem schreibt", en: "Everyone sees who writes to whom",
  },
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

export const betweenChoiceTexts: Record<PlayerChatSettings["between"], Record<Language, string>> = {
  nobody: { de: "Aus", en: "Off" },
  neighbours: { de: "Nur mit den Sitznachbarn", en: "Only with Neighbours" },
  everyone: { de: "Mit allen", en: "With everyone" },
};

export const openChoiceTexts: Record<PlayerChatSettings["open"], Record<Language, string>> = {
  byDay: { de: "Nur am Tag", en: "By day only" },
  always: { de: "Immer", en: "Always" },
};

export const readByChoiceTexts: Record<PlayerChatSettings["readBy"], Record<Language, string>> = {
  theTwo: { de: "Nein", en: "No" },
  moderatorToo: { de: "Ja", en: "Yes" },
};

export const noticedByChoiceTexts: Record<
  PlayerChatSettings["noticedBy"], Record<Language, string>
> = {
  nobody: { de: "Nein", en: "No" },
  everyone: { de: "Ja", en: "Yes" },
};
