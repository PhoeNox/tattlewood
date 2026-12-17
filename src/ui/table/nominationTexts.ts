// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const nominationTexts = {
  nominates: {
    de: (nominator: string, nominee: string) => `${nominator} nominiert ${nominee}`,
    en: (nominator: string, nominee: string) => `${nominator} nominates ${nominee}`,
  },
  votesOfNeeded: {
    de: (votes: number, needed: number) => `${votes} von ${needed}`,
    en: (votes: number, needed: number) => `${votes} of ${needed}`,
  },
  votes: {
    de: (votes: number) => (votes === 1 ? "1 Stimme" : `${votes} Stimmen`),
    en: (votes: number) => (votes === 1 ? "1 vote" : `${votes} votes`),
  },
  needed: {
    de: (needed: number) => (needed === 1 ? "1 Stimme nötig" : `${needed} Stimmen nötig`),
    en: (needed: number) => (needed === 1 ? "1 vote needed" : `${needed} votes needed`),
  },
  noMinimum: { de: "kein Minimum", en: "no minimum" },
  entered: { de: "Gleich wird abgestimmt.", en: "The vote begins soon." },
  closed: { de: "Abstimmung beendet.", en: "The vote is closed." },
  handRaised: { de: "Hand gehoben", en: "hand raised" },
  raiseHand: { de: "Hand heben", en: "Raise hand" },
  lowerHand: { de: "Hand senken", en: "Lower hand" },
  cannotVote: { de: "Du stimmst nicht mit ab.", en: "You do not vote." },
} satisfies Texts;
