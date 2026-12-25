// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatIdentityTexts = {
  title: { de: "Team", en: "Team" },
  team: { de: "Team", en: "Team" },
  believedTeam: {
    de: (playerName: string) => `${playerName} sieht als Team`,
    en: (playerName: string) => `${playerName} sees as Team`,
  },
  none: { de: "keine", en: "none" },
  likeRole: { de: "passend zur Rolle", en: "to match the Role" },
  secretUntilShown: {
    de: "Niemand sieht etwas davon, bevor du die Rollen zeigst.",
    en: "Nobody sees any of this before you show the Roles.",
  },
  secretTruth: {
    de: "Wer hier sitzt, sieht nur den unteren Wert. Eine Änderung oben bleibt geheim.",
    en: "Whoever sits here sees only the lower value. A change above stays secret.",
  },
} satisfies Texts;
