// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const roleSetupTexts = {
  title: { de: "Rollen", en: "Roles" },
  explanation: {
    de: "Wähle die Rollen für dieses Spiel. Du darfst von der Empfehlung des Regelwerks abweichen.",
    en: "Choose the Roles for this game. You may depart from what the Rulebook suggests.",
  },
  counts: {
    de: (chosen: number, suggested: number | undefined) =>
      suggested === undefined
        ? `Gewählt ${chosen}, keine Empfehlung für diese Zahl`
        : `Gewählt ${chosen}, empfohlen ${suggested}`,
    en: (chosen: number, suggested: number | undefined) =>
      suggested === undefined
        ? `Chosen ${chosen}, no suggestion for this number`
        : `Chosen ${chosen}, suggested ${suggested}`,
  },
  oneMore: {
    de: (role: string) => `${role} einmal mehr`,
    en: (role: string) => `One more ${role}`,
  },
  oneFewer: {
    de: (role: string) => `${role} einmal weniger`,
    en: (role: string) => `One fewer ${role}`,
  },
  total: {
    de: (roles: number, seats: number) =>
      `${roles} ${roles === 1 ? "Rolle" : "Rollen"} für ${seats} ${seats === 1 ? "Platz" : "Plätze"}`,
    en: (roles: number, seats: number) =>
      `${roles} ${roles === 1 ? "Role" : "Roles"} for ${seats} ${seats === 1 ? "Seat" : "Seats"}`,
  },
  deal: { de: "Rollen austeilen", en: "Deal the Roles" },
  dealAgain: { de: "Neu austeilen", en: "Deal again" },
  dealAdvice: {
    de: "Tattlewood verteilt die gewählten Rollen zufällig. Niemand sieht sie, bevor du sie zeigst.",
    en: "Tattlewood deals the chosen Roles at random. Nobody sees them before you show them.",
  },
  show: { de: "Rollen zeigen", en: "Show the Roles" },
  showAdvice: {
    de: "Danach sieht jeder Platz seine geglaubte Rolle und sein Team. Was du dort leer gelassen hast, wird aus Rolle und Team übernommen.",
    en: "Each Seat then sees its Believed Role and Team. What you left empty there is taken from the Role and Team.",
  },
} satisfies Texts;
