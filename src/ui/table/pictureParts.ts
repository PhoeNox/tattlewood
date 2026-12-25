// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { between, type Disc, type Rectangle } from "./tableGeometry";

/** For the name and a line of what else is told of the Player. */
export const nameHeight = 34;
export const nameLineHeight = 19;
const noteLineHeight = 15;
/** For one short word in the smallest letters. */
const narrowestNotes = 44;
const lowestSymbol = 14;
const symbolWidth = 18;

export interface PlacedNotes {
  readonly noteLine?: Rectangle;
  readonly noteLineBesideSymbol?: Rectangle;
  readonly freeBesideNotes: Rectangle;
}

/**
 * A symbol has room below the line of the notes, or else takes its beginning. Where neither leaves
 * enough to both, there is no such line beside a symbol.
 */
export function notesIn(picture: Rectangle, name: Rectangle, disc: Disc): PlacedNotes {
  const free = freePart(picture, name, disc);
  const line = noteLineIn(picture, name, disc);
  const isInPicture = Math.abs(line.y - picture.y) + line.height / 2 <= picture.height / 2;
  if (!isInPicture || line.width < narrowestNotes) return { freeBesideNotes: free };
  const written = joined(name, line);
  const below = freePart(picture, written, disc);
  const hasRoomBelow = Math.min(below.width, below.height) >= lowestSymbol;
  if (hasRoomBelow) {
    return { noteLine: line, noteLineBesideSymbol: line, freeBesideNotes: below };
  }
  const [left, right] = [line.x - line.width / 2, line.x + line.width / 2];
  const width = line.width - symbolWidth;
  const rest = { ...line, x: right - width / 2, width };
  if (width < narrowestNotes) return { noteLine: line, freeBesideNotes: free };
  const beginning = columnAt(left + symbolWidth / 2, picture, name, disc);
  return { noteLine: line, noteLineBesideSymbol: rest, freeBesideNotes: beginning };
}

/** For the symbols one above the other, from the name to the disc or the edge of the picture. */
function columnAt(x: number, picture: Rectangle, name: Rectangle, disc: Disc): Rectangle {
  const fromName = name.y < picture.y ? 1 : -1;
  const start = name.y + (fromName * name.height) / 2;
  const beside = Math.max(Math.abs(disc.x - x) - symbolWidth / 2, 0);
  // the line of the notes begins right at the disc, where rounding must not decide
  const isClearOfDisc = beside > disc.radius - 1e-6;
  const untilDisc = isClearOfDisc
    ? Infinity : Math.abs(disc.y - start) - halfWidthAt(disc, beside);
  const height = Math.min(picture.height - name.height, untilDisc);
  return { x, y: start + (fromName * height) / 2, width: symbolWidth, height };
}

/** As much of the line next to the name as the disc leaves. */
function noteLineIn(picture: Rectangle, name: Rectangle, disc: Disc): Rectangle {
  const isNameAtTop = name.y < picture.y;
  const fromName = (nameHeight + noteLineHeight) / 2;
  const y = name.y + (isNameAtTop ? fromName : -fromName);
  const above = Math.max(Math.abs(disc.y - y) - noteLineHeight / 2, 0);
  const halfCut = halfWidthAt(disc, above);
  const [left, right] = [picture.x - picture.width / 2, picture.x + picture.width / 2];
  const [from, to] = halfCut === 0 ? [left, right]
    : disc.x < picture.x
      ? [Math.max(left, disc.x + halfCut), right]
      : [left, Math.min(right, disc.x - halfCut)];
  return between(from, to, y - noteLineHeight / 2, y + noteLineHeight / 2);
}

/** Of the disc, so far from its middle. */
function halfWidthAt({ radius }: Disc, away: number): number {
  const squared = radius ** 2 - away ** 2;
  return squared > 0 ? Math.sqrt(squared) : 0;
}

/** As wide as the name, which the line lies along. */
function joined(name: Rectangle, noteLine: Rectangle): Rectangle {
  const [first, second] = name.y < noteLine.y ? [name, noteLine] : [noteLine, name];
  const [top, bottom] = [first.y - first.height / 2, second.y + second.height / 2];
  return { ...name, y: (top + bottom) / 2, height: bottom - top };
}

/**
 * What the name leaves, and with a disc the larger one of what is left above or below that and what
 * is left beside it, or the one with more room for a symbol where that is short.
 */
export function freePart(picture: Rectangle, name: Rectangle, disc?: Disc): Rectangle {
  const isNameAtTop = name.y < picture.y;
  const [left, right] = [picture.x - picture.width / 2, picture.x + picture.width / 2];
  const top = isNameAtTop ? name.y + name.height / 2 : picture.y - picture.height / 2;
  const bottom = isNameAtTop ? picture.y + picture.height / 2 : name.y - name.height / 2;
  if (disc === undefined) return between(left, right, top, bottom);
  const edges = {
    left: disc.x - disc.radius, right: disc.x + disc.radius,
    top: disc.y - disc.radius, bottom: disc.y + disc.radius,
  };
  const [upperEnd, lowerStart] = [Math.min(bottom, edges.top), Math.max(top, edges.bottom)];
  const [leftEnd, rightStart] = [Math.min(right, edges.left), Math.max(left, edges.right)];
  const parts = [
    isNameAtTop ? between(left, right, top, upperEnd) : between(left, right, lowerStart, bottom),
    disc.x < picture.x
      ? between(rightStart, right, top, bottom)
      : between(left, leftEnd, top, bottom),
  ];
  const symbolIn = ({ width, height }: Rectangle) => Math.min(width, height, lowestSymbol);
  const [best] = parts.toSorted((a, b) =>
    symbolIn(b) - symbolIn(a) || b.width * b.height - a.width * a.height);
  return best;
}
