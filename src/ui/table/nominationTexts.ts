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
  standsRaised: {
    de: "Deine Stimme steht: Hand gehoben.",
    en: "Your vote stands: hand raised.",
  },
  standsLowered: {
    de: "Deine Stimme steht: Hand nicht gehoben.",
    en: "Your vote stands: hand not raised.",
  },
  pointer: { de: "Zeiger", en: "Pointer" },
  pointerAt: {
    de: (seat: string) => `Zeiger bei ${seat}`,
    en: (seat: string) => `Pointer at ${seat}`,
  },
  pointerStarts: {
    de: (nominee: string) => `Der Zeiger beginnt beim Platz nach ${nominee}.`,
    en: (nominee: string) => `The pointer starts at the Seat after ${nominee}.`,
  },
} satisfies Texts;
