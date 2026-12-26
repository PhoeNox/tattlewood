// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const tableTexts = {
  seats: { de: "Plätze", en: "Seats" },
  camera: { de: (name: string) => `Kamera von ${name}`, en: (name: string) => `Camera of ${name}` },
  roleOf: {
    de: (playerName: string) => `Rolle von ${playerName}`,
    en: (playerName: string) => `Role of ${playerName}`,
  },
  moderator: { de: "Spielleitung", en: "Moderator" },
  moderatorCamera: { de: "Kamera der Spielleitung", en: "Camera of the Moderator" },
  unseenAtNight: {
    de: "Nacht: Niemand sieht dich",
    en: "Night: nobody sees you",
  },
  unseenAtNightExplained: {
    de: "Es ist Nacht: Niemand sieht deine Kamera. Sie bleibt an, und dein Bild kehrt am Morgen von selbst zurück.",
    en: "It is night: nobody sees your Camera. It stays on, and your picture returns by itself in the morning.",
  },
  disconnected: { de: "Nicht verbunden", en: "Not connected" },
  connecting: { de: "Verbindung wird aufgebaut", en: "Connecting" },
  speaking: { de: "Spricht", en: "Speaking" },
  away: { de: "Im Privatgespräch", en: "In a Private Talk" },
  microphoneOff: { de: "Mikrofon aus", en: "Microphone off" },
  wantsToSpeak: {
    de: (number: number) => `Hand zum Sprechen gehoben, Nummer ${number}`,
    en: (number: number) => `Hand raised to speak, number ${number}`,
  },
  believes: {
    de: (role: string) => `glaubt ${role}`,
    en: (role: string) => `believes ${role}`,
  },
  wins: {
    de: (team: string) => `Team ${team} gewinnt`,
    en: (team: string) => `Team ${team} wins`,
  },
} satisfies Texts;
