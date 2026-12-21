// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const mediaControlsTexts = {
  dismiss: { de: "Hinweis schließen", en: "Close this message" },
  replaced: {
    de: "Ein anderer Tab dieses Platzes nimmt teil. Spiele dort weiter. Sobald du ihn schließt, nimmst du hier wieder teil, mit Mikrofon und Kamera aus.",
    en: "Another tab of this Seat takes part. Carry on there. Once it is closed, you take part here again, with microphone and Camera off.",
  },
} satisfies Texts;

export const deviceTexts = {
  microphone: {
    turnOn: { de: "Mikrofon einschalten", en: "Turn microphone on" },
    turnOff: { de: "Mikrofon ausschalten", en: "Turn microphone off" },
    refused: {
      de: "Dein Browser gibt dein Mikrofon nicht frei. Erlaube es dieser Seite, meist über das Symbol neben der Adresse, und dem Browser in den Einstellungen deines Computers. Schalte es danach noch einmal ein.",
      en: "Your browser does not give access to your microphone. Allow it for this page, usually through the symbol next to the address, and for the browser in the settings of your computer. Then turn it on again.",
    },
    missing: {
      de: "Dein Browser findet kein Mikrofon. Schließe eines an oder schalte es am Gerät frei, und schalte es danach hier noch einmal ein.",
      en: "Your browser finds no microphone. Connect one or unlock it on your device, then turn it on here again.",
    },
    failed: {
      de: "Dein Mikrofon liefert keinen Ton. Vielleicht benutzt es gerade ein anderes Programm, oder es wurde getrennt. Schließe das andere Programm oder verbinde es neu, und schalte es danach noch einmal ein.",
      en: "Your microphone gives no sound. Another program may be using it, or it was disconnected. Close the other program or connect the microphone again, then turn it on again.",
    },
  },
  camera: {
    turnOn: { de: "Kamera einschalten", en: "Turn Camera on" },
    turnOff: { de: "Kamera ausschalten", en: "Turn Camera off" },
    refused: {
      de: "Dein Browser gibt deine Kamera nicht frei. Erlaube sie dieser Seite, meist über das Symbol neben der Adresse, und dem Browser in den Einstellungen deines Computers. Schalte sie danach noch einmal ein.",
      en: "Your browser does not give access to your camera. Allow it for this page, usually through the symbol next to the address, and for the browser in the settings of your computer. Then turn it on again.",
    },
    missing: {
      de: "Dein Browser findet keine Kamera. Schließe eine an oder schalte sie am Gerät frei, und schalte sie danach hier noch einmal ein.",
      en: "Your browser finds no camera. Connect one or unlock it on your device, then turn it on here again.",
    },
    failed: {
      de: "Deine Kamera liefert kein Bild. Vielleicht benutzt sie gerade ein anderes Programm, oder sie wurde getrennt. Schließe das andere Programm oder verbinde sie neu, und schalte sie danach noch einmal ein.",
      en: "Your camera gives no picture. Another program may be using it, or it was disconnected. Close the other program or connect the camera again, then turn it on again.",
    },
  },
} satisfies Record<string, Texts>;
