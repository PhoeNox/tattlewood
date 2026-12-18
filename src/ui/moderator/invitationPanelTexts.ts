// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const invitationPanelTexts = {
  invitation: { de: "Einladung", en: "Invitation" },
  invitationAdvice: {
    de: "Schicke diesen Link allen, die mitspielen. Er gilt für das ganze Spiel.",
    en: "Send this link to everyone who plays. It is valid for the whole game.",
  },
  copy: { de: "Einladung kopieren", en: "Copy Invitation" },
  copied: { de: "Kopiert", en: "Copied" },
  notCopied: {
    de: "Der Browser erlaubt das Kopieren nicht. Der Link ist markiert: Kopiere ihn von Hand.",
    en: "The browser does not allow copying. The link is selected: copy it by hand.",
  },
} satisfies Texts;
