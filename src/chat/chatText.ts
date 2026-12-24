// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { printable } from "../printable";

/** In UTF-16 units, as the length limit of an input field counts. */
export const LONGEST_CHAT_TEXT = 500;

/** What was typed as the text of a message; undefined for one that says nothing or is too long. */
export function chatText(typed: string): string | undefined {
  const text = printable(typed).trim();
  return text === "" || text.length > LONGEST_CHAT_TEXT ? undefined : text;
}
