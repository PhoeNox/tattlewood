// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * JSON writes each of them with six characters, which would let the messages of one game outgrow
 * the storage of a browser. Half an emoji is among them.
 */
const unprintable = /(?![\n\t])[\p{Cc}\p{Cs}]/gu;

export function printable(text: string): string {
  return text.replace(unprintable, "");
}
