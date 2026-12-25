// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const arrivalListTexts = {
  waiting: { de: "Wartet auf einen Platz", en: "Waiting for a Seat" },
  playerWaits: {
    de: (playerName: string) => `${playerName} wartet auf einen Platz`,
    en: (playerName: string) => `${playerName} is waiting for a Seat`,
  },
  nobodyWaiting: { de: "Niemand wartet.", en: "Nobody is waiting." },
  admit: { de: "Platz geben", en: "Give a Seat" },
  admitPlayer: {
    de: (playerName: string) => `${playerName} einen Platz geben`,
    en: (playerName: string) => `Give ${playerName} a Seat`,
  },
} satisfies Texts;
