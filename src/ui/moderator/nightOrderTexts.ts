// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const nightOrderTexts = {
  nightOrder: { de: "Nachtreihenfolge", en: "Night Order" },
  begin: {
    de: (phaseName: string) => `${phaseName} beginnen`,
    en: (phaseName: string) => `Begin ${phaseName}`,
  },
  notInPlay: { de: "nicht im Spiel", en: "not in play" },
} satisfies Texts;
