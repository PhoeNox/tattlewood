// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatIdentityTexts = {
  title: { de: "Rolle und Team", en: "Role and Team" },
  trueRole: { de: "Wahre Rolle", en: "True Role" },
  team: { de: "Team", en: "Team" },
  believedRole: {
    de: (playerName: string) => `${playerName} sieht als Rolle`,
    en: (playerName: string) => `${playerName} sees as Role`,
  },
  believedTeam: {
    de: (playerName: string) => `${playerName} sieht als Team`,
    en: (playerName: string) => `${playerName} sees as Team`,
  },
  none: { de: "keine", en: "none" },
  likeTrueRole: { de: "wie die wahre Rolle", en: "like the True Role" },
  likeRole: { de: "passend zur Rolle", en: "to match the Role" },
  believes: {
    de: (role: string) => `glaubt ${role}`,
    en: (role: string) => `believes ${role}`,
  },
  secretUntilShown: {
    de: "Niemand sieht etwas davon, bevor du die Rollen zeigst.",
    en: "Nobody sees any of this before you show the Roles.",
  },
  secretTruth: {
    de: "Wer hier sitzt, sieht nur die beiden unteren Werte. Eine Änderung oben bleibt geheim.",
    en: "Whoever sits here sees only the lower two values. A change above stays secret.",
  },
} satisfies Texts;
