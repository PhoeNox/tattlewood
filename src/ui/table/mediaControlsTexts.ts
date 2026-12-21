// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const mediaControlsTexts = {
  turnCameraOn: { de: "Kamera einschalten", en: "Turn Camera on" },
  turnCameraOff: { de: "Kamera ausschalten", en: "Turn Camera off" },
  dismiss: { de: "Hinweis schließen", en: "Close this message" },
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
} satisfies Texts;
