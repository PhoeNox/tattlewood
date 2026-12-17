// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const votePaceSettingsTexts = {
  heading: { de: "Tempo einer Abstimmung reihum", en: "Pace of a vote in turn" },
  seconds: {
    de: (seconds: number) => `${seconds} s je Platz`,
    en: (seconds: number) => `${seconds} s per Seat`,
  },
  purpose: {
    de: "So lange bleibt der Zeiger an jedem Platz. Das Tempo gilt ab der nächsten Abstimmung.",
    en: "This long the pointer stays at each Seat. The pace counts from the next vote on.",
  },
  label: { de: "Sekunden je Platz", en: "Seconds per Seat" },
} satisfies Texts;
