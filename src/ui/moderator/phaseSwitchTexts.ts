// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const phaseSwitchTexts = {
  begin: {
    de: (phaseName: string) => `${phaseName} beginnen`,
    en: (phaseName: string) => `Begin ${phaseName}`,
  },
} satisfies Texts;
