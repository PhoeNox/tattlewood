// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const notesPanelTexts = {
  notes: { de: "Notizen", en: "Notes" },
  onlyHere: {
    de: "Nur du siehst sie. Sie bleiben in deinem Browser.",
    en: "Only you see them. They stay in your browser.",
  },
  placeholder: {
    de: (playerName: string) => `Was hat ${playerName} behauptet?`,
    en: (playerName: string) => `What did ${playerName} claim?`,
  },
  hasNote: { de: "Notiz", en: "note" },
} satisfies Texts;
