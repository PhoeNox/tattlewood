// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatLifeTexts = {
  title: { de: "Leben", en: "Life" },
  alive: { de: "Lebt", en: "Alive" },
  pendingDeath: { de: "Tod vorgemerkt", en: "Pending Death" },
  dead: { de: "Tot", en: "Dead" },
  secret: {
    de: "Einen vorgemerkten Tod sieht niemand außer dir. Erst „Tot“ zeigt ihn allen.",
    en: "Nobody but you sees a Pending Death. Only “Dead” shows it to everyone.",
  },
  pendingDeaths: { de: "Vorgemerkte Tode", en: "Pending Deaths" },
  reveal: {
    de: (playerName: string) => `Tod von ${playerName} aufdecken`,
    en: (playerName: string) => `Reveal the death of ${playerName}`,
  },
} satisfies Texts;
