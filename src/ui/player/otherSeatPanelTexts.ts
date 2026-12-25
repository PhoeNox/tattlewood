// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const otherSeatPanelTexts = {
  guess: { de: "Deine Vermutung", en: "Your Guess" },
  noGuess: { de: "keine", en: "none" },
  onlyHere: { de: "Sie bleibt in deinem Browser.", en: "It stays in your browser." },
  guessOnSeat: {
    de: (roleName: string) => `${roleName}?`,
    en: (roleName: string) => `${roleName}?`,
  },
} satisfies Texts;
