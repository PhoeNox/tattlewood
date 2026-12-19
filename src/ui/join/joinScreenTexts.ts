// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const joinScreenTexts = {
  heading: { de: "Du bist eingeladen", en: "You are invited" },
  name: { de: "Dein Name", en: "Your name" },
  join: { de: "Beitreten", en: "Join" },
  addresses: {
    de: "Wenn du beitrittst, können alle am Tisch deine IP-Adresse sehen und du ihre. Auch die Relays und die Adressdienste von Google und Cloudflare sehen deine.",
    en: "If you join, everyone at the table can see your IP address, and you can see theirs. The relays and the address services of Google and Cloudflare see yours, too.",
  },
  relays: {
    de: "Öffentliche Relays übertragen die verschlüsselten Nachrichten für den Verbindungsaufbau. Danach sind eure Browser direkt verbunden.",
    en: "Public relays carry the encrypted messages that set up the connection. After that, your browsers are connected directly.",
  },
  connecting: { de: "Verbindung zur Spielleitung …", en: "Connecting to the Moderator …" },
  waiting: {
    de: "Du bist da. Die Spielleitung gibt dir gleich einen Platz.",
    en: "You are in. The Moderator will give you a Seat.",
  },
  seated: { de: "Du hast einen Platz.", en: "You have a Seat." },
  seatDeletedHeading: { de: "Dein Platz ist weg", en: "Your Seat is gone" },
  seatDeleted: {
    de: "Die Spielleitung hat deinen Platz entfernt oder jemand anderem gegeben. Du bekommst nichts mehr vom Tisch, bis du die Einladung neu öffnest.",
    en: "The Moderator has removed your Seat or given it to someone else. You receive nothing more from the table until you open the Invitation again.",
  },
  roomClosedHeading: { de: "Der Raum ist geschlossen", en: "The Room is closed" },
  roomClosed: {
    de: "Die Spielleitung hat den Raum verlassen. Diese Einladung gilt nicht mehr; für ein neues Spiel schickt sie dir eine neue.",
    en: "The Moderator has left the Room. This Invitation is no longer valid; for another game they send you a new one.",
  },
  relaysUnreachable: {
    de: "Tattlewood erreicht keines der Relays, über die die Verbindung aufgebaut wird. Prüfe deine Internetverbindung und ob die Uhr deines Computers richtig geht, denn Relays weisen Nachrichten mit falscher Zeit ab. Manche Netze sperren Relays auch: Versuche es dann in einem anderen.",
    en: "Tattlewood cannot reach any of the relays that set up the connection. Check your internet connection and that your computer’s clock is right, because relays refuse messages with a wrong time. Some networks block relays, too: then try another one.",
  },
  moderatorSilent: {
    de: "Die Spielleitung antwortet nicht. Frag sie, ob ihr Raum noch offen ist und ob du ihre aktuelle Einladung hast.",
    en: "The Moderator does not answer. Ask them whether their Room is still open and whether you have their current Invitation.",
  },
  directConnectionFailed: {
    de: "Die direkte Verbindung zur Spielleitung kommt nicht zustande; vermutlich sperrt eine Firewall oder der Browser sie. Versuche es in einem anderen Netz oder Browser, oder bitte die Spielleitung, ein TURN-Relay einzutragen.",
    en: "The direct connection to the Moderator does not open; a firewall or the browser probably blocks it. Try another network or browser, or ask the Moderator to enter a TURN relay.",
  },
  keepsTrying: {
    de: "Tattlewood versucht es weiter, solange diese Seite offen ist.",
    en: "Tattlewood keeps trying while this page is open.",
  },
  damagedHeading: {
    de: "Diese Einladung ist unvollständig",
    en: "This Invitation is incomplete",
  },
  damagedAdvice: {
    de: "Kopiere den ganzen Link oder bitte die Spielleitung, ihn noch einmal zu schicken.",
    en: "Copy the whole link, or ask the Moderator to send it again.",
  },
} satisfies Texts;
