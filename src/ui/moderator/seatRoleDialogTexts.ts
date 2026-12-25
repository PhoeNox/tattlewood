// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatRoleDialogTexts = {
  title: {
    de: (playerName: string) => `Rolle von ${playerName}`,
    en: (playerName: string) => `Role of ${playerName}`,
  },
  trueRole: { de: "Wahre Rolle", en: "True Role" },
  believedRole: { de: "Geglaubte Rolle", en: "Believed Role" },
  none: { de: "Keine Rolle", en: "No Role" },
  likeTrueRole: { de: "Wie die wahre Rolle", en: "Like the True Role" },
  secretUntilShown: {
    de: "Niemand sieht etwas davon, bevor du die Rollen zeigst.",
    en: "Nobody sees any of this before you show the Roles.",
  },
  staysSecret: {
    de: "Eine Änderung der wahren Rolle bleibt geheim.",
    en: "A change of the True Role stays secret.",
  },
  seenAtOnce: {
    de: (playerName: string) => `${playerName} sieht eine Änderung sofort.`,
    en: (playerName: string) => `${playerName} sees a change at once.`,
  },
} satisfies Texts;
