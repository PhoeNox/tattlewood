// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const notedRoleTexts = {
  guessTitle: {
    de: (playerName: string) => `Wer ist ${playerName}?`,
    en: (playerName: string) => `Who is ${playerName}?`,
  },
  bluffTitle: { de: "Was gibst du vor zu sein?", en: "What do you pretend to be?" },
  noGuess: { de: "Keine Vermutung", en: "No Guess" },
  noBluff: { de: "Kein Bluff", en: "No Bluff" },
  onlyHere: {
    de: "Nur du siehst das. Es bleibt in deinem Browser.",
    en: "Only you see this. It stays in your browser.",
  },
  guessOnDisc: {
    de: (roleName: string) => `${roleName}?`,
    en: (roleName: string) => `${roleName}?`,
  },
  bluffOnDisc: { de: "Bluff", en: "Bluff" },
  yourGuess: { de: "Deine Vermutung", en: "Your Guess" },
  yourBluff: { de: "Dein Bluff", en: "Your Bluff" },
} satisfies Texts;
