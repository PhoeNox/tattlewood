// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const timerDialogTexts = {
  open: { de: "Timer starten", en: "Start a timer" },
  title: { de: "Timer", en: "Timer" },
  minutes: { de: "Minuten", en: "Minutes" },
  message: { de: "Nachricht (freiwillig)", en: "Message (optional)" },
  usualMessage: { de: "Kommt zurück an den Tisch", en: "Come back to the table" },
  advice: {
    de: "Alle sehen die Zeit und die Nachricht. Ein laufender Timer wird ersetzt.",
    en: "Everyone sees the time and the message. A running timer is replaced.",
  },
  start: { de: "Starten", en: "Start" },
} satisfies Texts;
