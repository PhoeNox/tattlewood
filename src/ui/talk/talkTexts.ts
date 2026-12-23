// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const talkTexts = {
  privateTalk: { de: "Privatgespräch", en: "Private Talk" },
  privateTalks: { de: "Privatgespräche", en: "Private Talks" },
  askMore: { de: "Weitere dazubitten", en: "Ask more people" },
  talkingWith: {
    de: (names: string) => `Im Privatgespräch mit ${names}`,
    en: (names: string) => `In a Private Talk with ${names}`,
  },
  talkingAlone: { de: "Allein im Privatgespräch", en: "Alone in a Private Talk" },
  join: { de: "Dazukommen", en: "Join" },
  returnToTable: { de: "Zurück zum Tisch", en: "Back to the table" },
  makeSmall: { de: "Verkleinern", en: "Make small" },
  makeLarge: { de: "Vergrößern", en: "Make large" },
  ask: { de: "Um ein Privatgespräch bitten", en: "Ask for a Private Talk" },
  asked: { de: "Gesprächsanfrage gesendet", en: "Talk Request sent" },
  noConnection: {
    de: "Keine direkte Verbindung: Ihr könntet euch nicht hören und sehen",
    en: "No direct connection: you could not hear or see each other",
  },
  withdraw: { de: "Zurückziehen", en: "Withdraw" },
  requests: { de: "Gesprächsanfragen", en: "Talk Requests" },
  beginsTalk: {
    de: (playerName: string) => `${playerName} möchte mit dir sprechen`,
    en: (playerName: string) => `${playerName} would like to talk with you`,
  },
  joinsTheirs: {
    de: (playerName: string) => `${playerName} möchte, dass du dazukommst`,
    en: (playerName: string) => `${playerName} would like you to join them`,
  },
  joinsOwn: {
    de: (playerName: string) => `${playerName} möchte zu euch dazukommen`,
    en: (playerName: string) => `${playerName} would like to join you`,
  },
  joined: {
    de: (playerName: string) => `${playerName} ist zum Privatgespräch dazugekommen`,
    en: (playerName: string) => `${playerName} joined the Private Talk`,
  },
  left: {
    de: (playerName: string) => `${playerName} hat das Privatgespräch verlassen`,
    en: (playerName: string) => `${playerName} left the Private Talk`,
  },
  accept: { de: "Annehmen", en: "Accept" },
  decline: { de: "Ablehnen", en: "Decline" },
  declined: {
    de: (playerName: string) => `${playerName} hat deine Gesprächsanfrage abgelehnt`,
    en: (playerName: string) => `${playerName} declined your Talk Request`,
  },
  away: { de: "Im Privatgespräch", en: "In a Private Talk" },
} satisfies Texts;
