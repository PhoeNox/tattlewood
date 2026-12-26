// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const moderatorCentreTexts = {
  noSeats: { de: "Noch sitzt niemand am Tisch", en: "Nobody is seated yet" },
  seatCount: {
    de: (count: number) => (count === 1 ? "1 Platz" : `${count} Plätze`),
    en: (count: number) => (count === 1 ? "1 Seat" : `${count} Seats`),
  },
  chooseGame: { de: "Spiel wählen", en: "Choose a game" },
  whomNominates: {
    de: (nominator: string) => `Wen nominiert ${nominator}?`,
    en: (nominator: string) => `Whom does ${nominator} nominate?`,
  },
  clickSeat: { de: "Klicke einen Platz an.", en: "Click a Seat." },
  recall: { de: "Alle zurückrufen", en: "Recall everyone" },
} satisfies Texts;
