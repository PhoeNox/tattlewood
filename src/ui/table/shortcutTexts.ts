// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const shortcutTexts = {
  heading: { de: "Tastenkürzel", en: "Keyboard shortcuts" },
  space: { de: "Leertaste", en: "Space" },
  key: {
    de: (name: string) => `Taste: ${name}`,
    en: (name: string) => `Key: ${name}`,
  },
  hand: { de: "Hand heben oder senken", en: "Raise or lower your hand" },
  microphone: { de: "Mikrofon ein- oder ausschalten", en: "Turn microphone on or off" },
  drawer: {
    de: (title: string) => `${title} öffnen oder schließen`,
    en: (title: string) => `Open or close ${title}`,
  },
} satisfies Texts;
