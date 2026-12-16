// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { firstSupportedLanguage, isLanguage, type Language } from "../language";

const storageKey = "tattlewood.language";

class CurrentLanguage {
  #value = $state<Language>("en");

  get value() {
    return this.#value;
  }

  restore() {
    const remembered = localStorage.getItem(storageKey);
    this.#value = isLanguage(remembered) ? remembered : firstSupportedLanguage(navigator.languages);
  }

  choose(language: Language) {
    this.#value = language;
    localStorage.setItem(storageKey, language);
  }
}

export const currentLanguage = new CurrentLanguage();
