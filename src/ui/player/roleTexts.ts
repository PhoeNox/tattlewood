// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const roleTexts = {
  yourRole: { de: "Deine Rolle", en: "Your Role" },
  teamAndType: {
    de: (team: string, roleType: string) => `Team ${team}, ${roleType}`,
    en: (team: string, roleType: string) => `Team ${team}, ${roleType}`,
  },
  team: {
    de: (team: string) => `Team ${team}`,
    en: (team: string) => `Team ${team}`,
  },
  noRole: { de: "Keine Rolle", en: "No Role" },
  allRoles: { de: "Alle Rollen", en: "All Roles" },
} satisfies Texts;
