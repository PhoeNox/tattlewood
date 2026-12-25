// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const standingTexts = {
  leads: {
    de: (nominee: string, votes: string) => `${nominee} liegt vorn mit ${votes}`,
    en: (nominee: string, votes: string) => `${nominee} leads with ${votes}`,
  },
  tie: {
    de: (nominees: string, votes: string) => `Gleichstand mit ${votes}: ${nominees}`,
    en: (nominees: string, votes: string) => `Tie with ${votes}: ${nominees}`,
  },
  suffices: { de: "Das reicht.", en: "That is enough." },
  doesNotSuffice: { de: "Das reicht nicht.", en: "That is not enough." },
  and: { de: " und ", en: " and " },
} satisfies Texts;
