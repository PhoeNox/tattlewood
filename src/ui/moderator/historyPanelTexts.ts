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
  weighted: {
    de: (playerName: string, weight: number) => `${playerName} ×${weight}`,
    en: (playerName: string, weight: number) => `${playerName} ×${weight}`,
  },
  nobody: { de: "niemand", en: "nobody" },
  deletedSeat: { de: "(gelöschter Platz)", en: "(deleted Seat)" },
} satisfies Texts;
