// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const startScreenTexts = {
  purpose: {
    de: "Ein Tisch für Spiele mit geheimen Rollen",
    en: "A table for games of hidden roles",
  },
  howItWorks: {
    de: "Ihr redet miteinander, wo ihr wollt. Tattlewood zeigt allen den Tisch und hilft der Spielleitung.",
    en: "Talk to each other wherever you like. Tattlewood shows everyone the table and assists the Moderator.",
  },
  openRoom: { de: "Raum eröffnen", en: "Open a Room" },
  addresses: {
    de: "Wenn du einen Raum eröffnest, können die Mitspielenden deine IP-Adresse sehen. Auch die Relays und die Adressdienste von Google und Cloudflare sehen sie, ebenso ein TURN-Relay, das du einträgst.",
    en: "If you open a Room, the Players can see your IP address. The relays and the address services of Google and Cloudflare see it, too, and so does a TURN relay you enter.",
  },
} satisfies Texts;
