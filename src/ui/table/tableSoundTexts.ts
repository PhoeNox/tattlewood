// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const tableSoundTexts = {
  turnOn: { de: "Ton einschalten", en: "Turn sound on" },
  blocked: {
    de: "Dein Browser hat den Ton blockiert. Bis du ihn einschaltest, hörst du die anderen nicht.",
    en: "Your browser has blocked the sound. Until you turn it on, you do not hear the others.",
  },
} satisfies Texts;
