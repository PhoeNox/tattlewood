// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatNominationsTexts = {
  nominate: { de: "Nominiert …", en: "Nominates …" },
  nominated: { de: "Hat nominiert:", en: "Nominated:" },
  wasNominated: { de: "Wurde nominiert:", en: "Was nominated:" },
  today: {
    de: (count: number, limit: number) => `heute ${count} von ${limit}`,
    en: (count: number, limit: number) => `${count} of ${limit} today`,
  },
} satisfies Texts;
