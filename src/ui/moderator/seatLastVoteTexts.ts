// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatLastVoteTexts = {
  title: { de: "Letzte Stimme", en: "Last vote" },
  available: { de: "Vorhanden", en: "Available" },
  spent: { de: "Verbraucht", en: "Spent" },
  public: {
    de: "Sie zählt erst nach dem Tod. Dann sehen alle, ob sie noch vorhanden ist.",
    en: "It matters only after death. Everyone then sees whether it is still available.",
  },
} satisfies Texts;
