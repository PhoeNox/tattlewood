// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const moderatorScreenTexts = {
  noSeats: { de: "Noch sitzt niemand am Tisch", en: "Nobody is seated yet" },
  seatCount: {
    de: (count: number) => (count === 1 ? "1 Platz" : `${count} Plätze`),
    en: (count: number) => (count === 1 ? "1 Seat" : `${count} Seats`),
  },
  offline: { de: "offline", en: "offline" },
  backToTable: { de: "Zurück zum Tisch", en: "Back to the table" },
  invitation: { de: "Einladung", en: "Invitation" },
  invitationAdvice: {
    de: "Schicke diesen Link allen, die mitspielen. Er gilt für das ganze Spiel.",
    en: "Send this link to everyone who plays. It is valid for the whole game.",
  },
  copy: { de: "Einladung kopieren", en: "Copy Invitation" },
  copied: { de: "Kopiert", en: "Copied" },
  notCopied: {
    de: "Der Browser erlaubt das Kopieren nicht. Der Link ist markiert: Kopiere ihn von Hand.",
    en: "The browser does not allow copying. The link is selected: copy it by hand.",
  },
  waiting: { de: "Wartet auf einen Platz", en: "Waiting for a Seat" },
  nobodyWaiting: { de: "Niemand wartet.", en: "Nobody is waiting." },
  admit: { de: "Platz geben", en: "Give a Seat" },
  admitPlayer: {
    de: (playerName: string) => `${playerName} einen Platz geben`,
    en: (playerName: string) => `Give ${playerName} a Seat`,
  },
} satisfies Texts;
