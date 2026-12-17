// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const turnRelaySettingsTexts = {
  heading: { de: "TURN-Relay", en: "TURN relay" },
  none: { de: "keines", en: "none" },
  set: { de: "eingetragen", en: "entered" },
  purpose: {
    de: "Ein eigenes TURN-Relay hilft Mitspielenden hinter strengen Firewalls beim Beitreten. Es sieht ihre IP-Adressen, und alle, die beitreten, erhalten seine Zugangsdaten verschlüsselt.",
    en: "A TURN relay of your own helps Players behind strict firewalls to join. It sees their IP addresses, and every Player who joins receives its credentials, encrypted.",
  },
  url: { de: "Adresse", en: "Address" },
  username: { de: "Benutzername", en: "User name" },
  credential: { de: "Passwort", en: "Password" },
  save: { de: "Speichern", en: "Save" },
  remove: { de: "Entfernen", en: "Remove" },
  saved: {
    de: "Gespeichert. Das Relay gilt für alle, die ab jetzt beitreten.",
    en: "Saved. The relay counts for everyone who joins from now on.",
  },
  removed: {
    de: "Entfernt. Wer ab jetzt beitritt, verbindet sich ohne TURN-Relay.",
    en: "Removed. Everyone who joins from now on connects without a TURN relay.",
  },
  notTurn: {
    de: "Die Adresse beginnt mit turn: oder turns:, zum Beispiel turn:relay.example.org:3478.",
    en: "The address starts with turn: or turns:, for example turn:relay.example.org:3478.",
  },
} satisfies Texts;
