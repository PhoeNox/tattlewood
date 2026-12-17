// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const tableTexts = {
  seats: { de: "Plätze", en: "Seats" },
  believes: {
    de: (role: string) => `glaubt ${role}`,
    en: (role: string) => `believes ${role}`,
  },
  wins: {
    de: (team: string) => `Team ${team} gewinnt`,
    en: (team: string) => `Team ${team} wins`,
  },
} satisfies Texts;
