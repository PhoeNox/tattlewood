// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const roomProblemsTexts = {
  relaysUnreachable: {
    de: "Tattlewood erreicht keines der Relays, über die Mitspielende beitreten, deshalb kann gerade niemand beitreten. Prüfe deine Internetverbindung und ob die Uhr deines Computers richtig geht, denn Relays weisen Nachrichten mit falscher Zeit ab.",
    en: "Tattlewood cannot reach any of the relays through which Players join, so nobody can join right now. Check your internet connection and that your computer’s clock is right, because relays refuse messages with a wrong time.",
  },
  noDirectConnections: {
    de: "Dieser Browser kann keine direkten Verbindungen öffnen, deshalb kann niemand beitreten. Erlaube WebRTC in den Einstellungen oder Erweiterungen des Browsers, oder eröffne den Raum in einem anderen Browser.",
    en: "This browser cannot open direct connections, so nobody can join. Allow WebRTC in the settings or extensions of the browser, or open the Room in another browser.",
  },
  turnRelayRefused: {
    de: "Der Browser lehnt dein TURN-Relay ab, deshalb kann niemand beitreten. Prüfe seine Adresse und Zugangsdaten oder entferne es.",
    en: "The browser refuses your TURN relay, so nobody can join. Check its address and credentials, or remove it.",
  },
} satisfies Texts;
