// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const nightOrderTexts = {
  nightOrder: { de: "Nachtreihenfolge", en: "Night Order" },
  notInPlay: { de: "nicht im Spiel", en: "not in play" },
  onlyAtNight: {
    de: "In der Nacht steht hier, wen du nacheinander weckst.",
    en: "At night this says whom to wake one after the other.",
  },
} satisfies Texts;
