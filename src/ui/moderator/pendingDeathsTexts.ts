// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const pendingDeathsTexts = {
  pendingDeaths: { de: "Vorgemerkte Tode", en: "Pending Deaths" },
  reveal: {
    de: (playerName: string) => `Tod von ${playerName} aufdecken`,
    en: (playerName: string) => `Reveal the death of ${playerName}`,
  },
} satisfies Texts;
