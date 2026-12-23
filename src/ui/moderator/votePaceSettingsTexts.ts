// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const votePaceSettingsTexts = {
  heading: { de: "Tempo einer Abstimmung reihum", en: "Pace of a vote in turn" },
  seconds: {
    de: (seconds: number) => `${seconds.toLocaleString("de")} s je Platz`,
    en: (seconds: number) => `${seconds} s per Seat`,
  },
  purpose: {
    de: "So lange braucht der Zeiger von Platz zu Platz. Das Tempo gilt ab der nächsten Abstimmung.",
    en: "The pointer takes this long from Seat to Seat. The pace counts from the next vote on.",
  },
  label: { de: "Sekunden je Platz", en: "Seconds per Seat" },
  shortPaces: {
    de: "Bei sehr hohem Tempo bleibt keine Zeit zu reagieren.",
    en: "Very short paces leave no time to react.",
  },
} satisfies Texts;
