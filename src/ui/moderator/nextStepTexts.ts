// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const nextStepTexts = {
  deal: { de: "Rollen austeilen", en: "Deal the Roles" },
  dealAgain: { de: "Neu austeilen", en: "Deal again" },
  chooseFirst: {
    de: "Wähle zuerst rechts unter „Austeilen“ die Rollen.",
    en: "First choose the Roles at the right, under “Deal”.",
  },
  show: { de: "Rollen zeigen", en: "Show the Roles" },
  begin: {
    de: (phaseName: string) => `${phaseName} beginnen`,
    en: (phaseName: string) => `Begin ${phaseName}`,
  },
  revealOne: {
    de: (playerName: string) => `Tod von ${playerName} aufdecken`,
    en: (playerName: string) => `Reveal the death of ${playerName}`,
  },
  revealAll: {
    de: (count: number) => `${count} Tode aufdecken`,
    en: (count: number) => `Reveal ${count} deaths`,
  },
  startVote: { de: "Abstimmung starten", en: "Start the vote" },
  closeVote: { de: "Abstimmung schließen", en: "Close the vote" },
  endPointer: { de: "Zeiger vorzeitig beenden", en: "End the pointer early" },
  pointerRuns: {
    de: "Der Zeiger läuft und lässt sich nicht anhalten. Sein Tempo stellst du im Menü oben rechts ein.",
    en: "The pointer is running and cannot be paused. Its pace is set in the menu at the top right.",
  },
  changeVotes: {
    de: "Stimmen änderst du beim jeweiligen Platz unter „Mehr“.",
    en: "Change a vote at its Seat, under “More”.",
  },
  cancel: { de: "Nominierung abbrechen", en: "Cancel the nomination" },
} satisfies Texts;
