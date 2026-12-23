// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { MissingName } from "../../content/missingNames";
import type { Texts } from "../texts";

export const gameChoiceTexts = {
  title: { de: "Spiel wählen", en: "Choose a game" },
  roleSets: { de: "Rollenset", en: "Role Set" },
  rulebooks: { de: "Regelwerk", en: "Rulebook" },
  explanation: {
    de: "Das Rollenset bestimmt die Rollen, das Regelwerk die Regeln für das ganze Spiel. Du wählst beide getrennt.",
    en: "The Role Set decides the Roles, the Rulebook the rules of the whole game. You choose them separately.",
  },
  chooseBoth: {
    de: "Wähle ein Rollenset und ein Regelwerk.",
    en: "Choose a Role Set and a Rulebook.",
  },
  chosen: {
    de: (roleSet: string, rulebook: string) => `Gewählt: ${roleSet} mit ${rulebook}`,
    en: (roleSet: string, rulebook: string) => `Chosen: ${roleSet} with ${rulebook}`,
  },
  doNotFit: {
    de: (roleSet: string, rulebook: string) =>
      `${roleSet} lässt sich nicht mit ${rulebook} spielen. Im Regelwerk fehlen:`,
    en: (roleSet: string, rulebook: string) =>
      `${roleSet} cannot be played with ${rulebook}. The Rulebook lacks:`,
  },
} satisfies Texts;

export const missingNameTexts = {
  role: {
    de: (id: string) => `Rolle „${id}“`,
    en: (id: string) => `Role “${id}”`,
  },
  roleType: {
    de: (id: string) => `Rollentyp „${id}“`,
    en: (id: string) => `Role Type “${id}”`,
  },
  team: {
    de: (id: string) => `Team „${id}“`,
    en: (id: string) => `Team “${id}”`,
  },
} satisfies Record<MissingName["kind"], Texts[string]>;
