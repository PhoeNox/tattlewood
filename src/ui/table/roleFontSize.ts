// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

const largest = 18;
const smallestLegible = 8;
/** Of the display font, in proportion to its size. */
const letterWidth = 0.5;
const widthPerDisc = 0.88;
/** Three lines leave room for the mark of a Team above them. */
const sizePerDisc = 0.2;

/** In pixels, so that the longest word of a Role is as wide as its disc at most. */
export function roleFontSize(role: string, discSize: number): number {
  const lengths = role.split(/[\s-]+/).map((word) => word.length);
  const fitting = (discSize * widthPerDisc) / (Math.max(...lengths) * letterWidth);
  return Math.max(smallestLegible, Math.min(largest, discSize * sizePerDisc, fitting));
}
