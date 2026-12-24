// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatLock } from "../../chat/chatRules";
import { goesToModerator, type ChatPartner } from "../../chat/chats";
import type { ChatSettings, PlayerChatSettings } from "../../content/chatSettings";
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
  readByModerator: {
    de: "Die Spielleitung liest diesen Chat mit.", en: "The Moderator reads this Chat.",
  },
  notReadByModerator: {
    de: "Die Spielleitung liest diesen Chat nicht mit.",
    en: "The Moderator does not read this Chat.",
  },
  copiesWait: {
    de: "Was die Spielleitung hier mitliest, bekommt sie, sobald sie wieder online ist.",
    en: "What the Moderator reads here reaches them once they are back online.",
  },
  readFromHere: {
    de: "Ab hier liest die Spielleitung mit", en: "The Moderator reads along from here",
  },
  notReadFromHere: {
    de: "Ab hier liest die Spielleitung nicht mit",
    en: "The Moderator does not read along from here",
  },
  chatsReadAlong: { de: "Mitgelesene Chats", en: "Chats you read along" },
  envelope: {
    de: (from: string, to: string) => `${from} schreibt an ${to}`,
    en: (from: string, to: string) => `${from} writes to ${to}`,
  },
  pair: {
    de: (one: string, other: string) => `${one} und ${other}`,
    en: (one: string, other: string) => `${one} and ${other}`,
  },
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

export const betweenRuleTexts: Record<PlayerChatSettings["between"], Record<Language, string>> = {
  nobody: { de: "Chats zwischen Mitspielenden: aus", en: "Player Chats: off" },
  neighbours: {
    de: "Chats zwischen Mitspielenden: nur mit den Sitznachbarn",
    en: "Player Chats: only with Neighbours",
  },
  everyone: { de: "Chats zwischen Mitspielenden: mit allen", en: "Player Chats: with everyone" },
};

/** Told only while there are Player Chats at all. */
export const openRuleTexts: Record<PlayerChatSettings["open"], Record<Language, string>> = {
  byDay: {
    de: "Chats zwischen Mitspielenden: nur am Tag offen", en: "Player Chats: open by day only",
  },
  always: { de: "Chats zwischen Mitspielenden: immer offen", en: "Player Chats: always open" },
};

/** Told only while there are Player Chats at all. */
export const readByRuleTexts: Record<PlayerChatSettings["readBy"], Record<Language, string>> = {
  theTwo: {
    de: "Chats zwischen Mitspielenden: Die Spielleitung liest nicht mit",
    en: "Player Chats: the Moderator does not read them",
  },
  moderatorToo: {
    de: "Chats zwischen Mitspielenden: Die Spielleitung liest mit",
    en: "Player Chats: the Moderator reads them",
  },
};

/** Told only while there are Player Chats at all. */
export const noticedByRuleTexts: Record<
  PlayerChatSettings["noticedBy"], Record<Language, string>
> = {
  nobody: {
    de: "Chats zwischen Mitspielenden: Die Runde sieht nicht, wer wem schreibt",
    en: "Player Chats: the table does not see who writes to whom",
  },
  everyone: {
    de: "Chats zwischen Mitspielenden: Alle sehen, wer wem schreibt",
    en: "Player Chats: everyone sees who writes to whom",
  },
};

type LockTexts = Record<ChatLock, Record<Language, string>>;

/** Why nobody can write now, in the words for a Player Chat. */
const lockTexts: LockTexts = {
  off: {
    de: "Die Chats zwischen Mitspielenden sind ausgeschaltet.",
    en: "The Player Chats are turned off.",
  },
  night: {
    de: "Die Chats zwischen Mitspielenden sind nachts geschlossen.",
    en: "The Player Chats are closed at night.",
  },
  notNeighbours: {
    de: "Ihr könnt euch nur schreiben, wenn ihr nebeneinander sitzt.",
    en: "You can only write to each other while you are Neighbours.",
  },
  moderatorOffline: {
    de: "Solange die Spielleitung offline ist, kann hier niemand schreiben.",
    en: "Nobody can write here while the Moderator is offline.",
  },
  otherPage: {
    de: "Ein anderer Tab dieses Platzes nimmt teil. Nur dort kannst du hier schreiben.",
    en: "Another tab of this Seat takes part. You can only write here from that one.",
  },
  playerOffline: { de: "Diese Person ist offline.", en: "This Player is offline." },
  noDirectConnection: {
    de: "Zu dieser Person gibt es gerade keine direkte Verbindung.",
    en: "There is no direct connection to this Player.",
  },
};

const publicLockTexts: Partial<LockTexts> = {
  off: {
    de: "Der öffentliche Chat ist ausgeschaltet.",
    en: "The Public Chat is turned off.",
  },
  night: {
    de: "Der öffentliche Chat ist nachts geschlossen.",
    en: "The Public Chat is closed at night.",
  },
};

const moderatorLockTexts: Partial<LockTexts> = {
  off: {
    de: "Die Chats mit der Spielleitung sind ausgeschaltet.",
    en: "The Moderator Chats are turned off.",
  },
};

export function lockTextOf(
  isModerator: boolean, partner: ChatPartner, lock: ChatLock,
): Record<Language, string> {
  if (partner === "table") return publicLockTexts[lock] ?? lockTexts[lock];
  const isModeratorChat = isModerator || goesToModerator(partner);
  return (isModeratorChat ? moderatorLockTexts[lock] : undefined) ?? lockTexts[lock];
}
