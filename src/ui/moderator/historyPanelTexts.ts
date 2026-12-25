// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const historyPanelTexts = {
  history: { de: "Verlauf", en: "History" },
  died: {
    de: (playerName: string) => `${playerName} ist gestorben.`,
    en: (playerName: string) => `${playerName} died.`,
  },
  returned: {
    de: (playerName: string) => `${playerName} lebt wieder.`,
    en: (playerName: string) => `${playerName} returned to life.`,
  },
  snapshotSent: {
    de: (playerName: string) => `${playerName} hat eine Momentaufnahme erhalten.`,
    en: (playerName: string) => `${playerName} received a Snapshot.`,
  },
  voters: {
    de: (names: string) => `Dafür: ${names}`,
    en: (names: string) => `For: ${names}`,
  },
  // the no-break space keeps the weight on the line of its name
  weighted: {
    de: (playerName: string, weight: number) => `${playerName}\u00a0×${weight}`,
    en: (playerName: string, weight: number) => `${playerName}\u00a0×${weight}`,
  },
  nobody: { de: "niemand", en: "nobody" },
} satisfies Texts;
