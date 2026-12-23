// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const talkTexts = {
  privateTalk: { de: "Privatgespräch", en: "Private Talk" },
  returnToTable: { de: "Zurück zum Tisch", en: "Back to the table" },
  ask: { de: "Um ein Privatgespräch bitten", en: "Ask for a Private Talk" },
  asked: { de: "Gesprächsanfrage gesendet", en: "Talk Request sent" },
  withdraw: { de: "Zurückziehen", en: "Withdraw" },
  requests: { de: "Gesprächsanfragen", en: "Talk Requests" },
  wantsToTalk: {
    de: (playerName: string) => `${playerName} möchte mit dir sprechen`,
    en: (playerName: string) => `${playerName} would like to talk with you`,
  },
  accept: { de: "Annehmen", en: "Accept" },
  decline: { de: "Ablehnen", en: "Decline" },
  declined: {
    de: (playerName: string) => `${playerName} hat deine Gesprächsanfrage abgelehnt`,
    en: (playerName: string) => `${playerName} declined your Talk Request`,
  },
  away: { de: "Im Privatgespräch", en: "In a Private Talk" },
} satisfies Texts;
