// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export const languages = ["de", "en"] as const;

export type Language = (typeof languages)[number];

export function isLanguage(value: unknown): value is Language {
  return languages.some((language) => language === value);
}

export function firstSupportedLanguage(languageTags: readonly string[]): Language {
  const primaryTags = languageTags.map((tag) => tag.toLowerCase().split("-")[0]);
  return primaryTags.find(isLanguage) ?? "en";
}
