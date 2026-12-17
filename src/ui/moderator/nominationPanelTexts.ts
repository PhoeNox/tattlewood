// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const nominationPanelTexts = {
  nominations: { de: "Nominierungen", en: "Nominations" },
  enter: { de: "Nominierung eintragen", en: "Enter a nomination" },
  whoNominates: { de: "Wer nominiert?", en: "Who nominates?" },
  whomNominates: {
    de: (nominator: string) => `Wen nominiert ${nominator}?`,
    en: (nominator: string) => `Whom does ${nominator} nominate?`,
  },
  clickSeat: { de: "Klicke einen Platz an.", en: "Click a Seat." },
  cancel: { de: "Nominierung abbrechen", en: "Cancel the nomination" },
  startVote: { de: "Abstimmung starten", en: "Start the vote" },
  closeVote: { de: "Abstimmung schließen", en: "Close the vote" },
  endPointer: { de: "Zeiger vorzeitig beenden", en: "End the pointer early" },
  pointerRuns: {
    de: "Der Zeiger läuft und lässt sich nicht anhalten. Sein Tempo stellst du in den Einstellungen ein.",
    en: "The pointer is running and cannot be paused. Its pace is set in the settings.",
  },
  aborted: {
    de: "Abstimmung abgebrochen, sie zählt nicht. Starte sie neu oder brich die Nominierung ab.",
    en: "The vote was aborted and did not count. Start it again or cancel the nomination.",
  },
  changeVotes: {
    de: "Stimmen änderst du beim jeweiligen Platz.",
    en: "Change a vote at its Seat.",
  },
  leads: {
    de: (nominee: string, votes: string) => `${nominee} liegt vorn mit ${votes}`,
    en: (nominee: string, votes: string) => `${nominee} leads with ${votes}`,
  },
  tie: {
    de: (nominees: string, votes: string) => `Gleichstand mit ${votes}: ${nominees}`,
    en: (nominees: string, votes: string) => `Tie with ${votes}: ${nominees}`,
  },
  suffices: { de: "Das reicht.", en: "That is enough." },
  doesNotSuffice: { de: "Das reicht nicht.", en: "That is not enough." },
  and: { de: " und ", en: " and " },
  nominated: {
    de: (limit: number) => `Haben nominiert, erlaubt ${limit}-mal`,
    en: (limit: number) => `Nominated, allowed ${limit} ${limit === 1 ? "time" : "times"}`,
  },
  wereNominated: {
    de: (limit: number) => `Wurden nominiert, erlaubt ${limit}-mal`,
    en: (limit: number) => `Were nominated, allowed ${limit} ${limit === 1 ? "time" : "times"}`,
  },
  nobody: { de: "noch niemand", en: "nobody yet" },
} satisfies Texts;
