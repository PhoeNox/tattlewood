// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** What a table can do with the tags at a Seat. */
export interface Tagging {
  /** Names the plus. */
  readonly addName: string;
  /** Names the click on a tag, which takes it away. */
  readonly removeName: (text: string) => string;
  /** Opens the dialog, from the plus and from what stands for the tags without room. */
  readonly onopen: () => void;
  readonly onremove: (tag: number) => void;
}
