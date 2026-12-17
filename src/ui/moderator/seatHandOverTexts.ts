// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatHandOverTexts = {
  heading: { de: "Platz übergeben", en: "Hand the Seat over" },
  advice: {
    de: "Alles, was zum Platz gehört, bleibt. Wer bisher hier saß, kommt nicht mehr auf ihn zurück.",
    en: "Everything that belongs to the Seat stays. Whoever sat here before cannot return to it.",
  },
  nobodyWaiting: {
    de: "Niemand wartet, der den Platz übernehmen könnte.",
    en: "Nobody is waiting who could take the Seat.",
  },
  handOver: {
    de: (playerName: string) => `Platz an ${playerName} übergeben`,
    en: (playerName: string) => `Hand the Seat over to ${playerName}`,
  },
} satisfies Texts;
