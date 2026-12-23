// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * The largest width at which this many pictures of 4:3, each with its name below, fit into the
 * surrounding size container, as a CSS length: the best of all numbers of columns. `--gap` stands
 * between two pictures, and `--name-height` is what a name takes.
 *
 * A row keeps half a pixel to spare: a browser that rounds the widths up would otherwise wrap its
 * last picture into a row for which there is no room.
 */
export function largestPictureWidth(count: number): string {
  const choices = Array.from({ length: count }, (_, index) => {
    const columns = index + 1;
    const rows = Math.ceil(count / columns);
    const byWidth = `(100cqw - 0.5px - ${columns - 1} * var(--gap)) / ${columns}`;
    const rowHeight = `(100cqh - ${rows - 1} * var(--gap)) / ${rows}`;
    const byHeight = `(${rowHeight} - var(--name-height)) * 4 / 3`;
    return `min(${byWidth}, ${byHeight})`;
  });
  return `max(${choices.join(", ")})`;
}
