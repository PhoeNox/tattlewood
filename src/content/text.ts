// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { languages, type Language } from "../language";

export type Text = string | Partial<Record<Language, string>>;

export function textIn(text: Text, language: Language): string {
  if (typeof text === "string") return text;
  const existing = languages.find((other) => text[other] !== undefined);
  return text[language] ?? (existing && text[existing]) ?? "";
}
