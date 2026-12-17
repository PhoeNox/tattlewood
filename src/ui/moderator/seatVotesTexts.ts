// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatVotesTexts = {
  title: { de: "Stimmen", en: "Votes" },
  day: {
    de: (day: number, nomination: string) => `Tag ${day}: ${nomination}`,
    en: (day: number, nomination: string) => `Day ${day}: ${nomination}`,
  },
  raised: { de: "Hand gehoben", en: "Hand raised" },
  weight: { de: "Gewicht", en: "Weight" },
} satisfies Texts;
