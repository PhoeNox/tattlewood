// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { circleLayout, type SeatPlace } from "./circleLayout";
import {
  controls, seatCounts, supportedTables, layoutOf, tables, tablesOfEverySize,
} from "./circleLayout.fixtures";
import { nameHeight } from "./pictureParts";
import type { Box, Point, Size } from "./tableGeometry";

/** A box, or with a radius a disc around the middle of it. */
interface Part extends Box {
  readonly name: string;
  readonly radius?: number;
}

function middleOf({ left, top, width, height }: Box) {
  return { x: left + width / 2, y: top + height / 2 };
}

function disc(name: string, { left, top }: Point, size: number): Part {
  const radius = size / 2;
  return { name, left: left - radius, top: top - radius, width: size, height: size, radius };
}

const rounding = 1e-6;

function overlap(a: Part, b: Part): boolean {
  if (a.radius === undefined && b.radius === undefined) {
    return a.left + rounding < b.left + b.width && b.left + rounding < a.left + a.width
      && a.top + rounding < b.top + b.height && b.top + rounding < a.top + a.height;
  }
  const [round, other] = a.radius === undefined ? [b, a] : [a, b];
  const { x, y } = middleOf(round);
  if (other.radius !== undefined) {
    const { x: otherX, y: otherY } = middleOf(other);
    return Math.hypot(x - otherX, y - otherY) < round.radius! + other.radius;
  }
  const beside = Math.max(other.left - x, 0, x - other.left - other.width);
  const above = Math.max(other.top - y, 0, y - other.top - other.height);
  return Math.hypot(beside, above) < round.radius! - rounding;
}

function nameOf({ picture, nameAt }: SeatPlace): Box {
  const top = nameAt === "top" ? picture.top : picture.top + picture.height - nameHeight;
  return { ...picture, top, height: nameHeight };
}

function discOf(place: SeatPlace): Part {
  return discIn("disc", place.disc);
}

function discIn(name: string, { left, top, width }: Box): Part {
  return disc(name, { left: left + width / 2, top: top + width / 2 }, width);
}

test.each(supportedTables)("$seatCount Seats in $window: nothing covers anything else", ({ seatCount, window }) => {
  const { table, covered } = tables[window];
  const { seats, moderatorPicture, moderatorFree, middle, envelopeWidth } =
    layoutOf(seatCount, window);
  const fixed: Part[] = [
    { name: "picture of the Moderator", ...moderatorPicture },
    { name: "middle", ...middle },
    { name: "controls", ...covered, left: table.width - covered.width, top: 0 },
  ];
  const partsOf = seats.map((place) => {
    const { picture, innerSide, vote, voteInDeath, free, envelope } = place;
    const envelopeHeight = (envelopeWidth * 2) / 3;
    return {
      solid: [{ name: "picture", ...picture }, discOf(place), { name: "Markers", ...innerSide }],
      passing: [{ name: "Pointer", ...place.pointer }],
      name: { name: "name", ...nameOf(place) },
      signs: [discIn("vote", vote), discIn("vote in death", voteInDeath)],
      free: { name: "free part", ...free },
      envelope: {
        name: "Envelope",
        left: envelope.left - envelopeWidth / 2,
        top: envelope.top - envelopeHeight / 2,
        width: envelopeWidth,
        height: envelopeHeight,
      },
    };
  });

  const faults: string[] = [];
  const check = (index: number, part: Part, others: readonly Part[]) => {
    faults.push(...others.filter((other) => overlap(part, other))
      .map((other) => `${part.name} at Seat ${index + 1} and ${other.name}`));
  };
  partsOf.forEach(({ solid, passing, name, signs, free, envelope }, index) => {
    const [, ownDisc, ownMarkers] = solid;
    const elsewhere = partsOf.filter((_, other) => other !== index).flatMap((other) => other.solid);
    [...solid, ...passing, ...signs]
      .forEach((part) => check(index, part, [...elsewhere, ...fixed]));
    passing.forEach((part) => check(index, part, [...solid, ...signs]));
    signs.forEach((part) => check(index, part, [name, ownMarkers]));
    check(index, ownDisc, [name, ownMarkers]);
    check(index, ownMarkers, [solid[0]]);
    check(index, free, [ownDisc, name]);
    check(index, envelope, [ownDisc, { ...name, name: "own name", ...nameLineOf(seats[index]) }]);
    [...solid, ...passing, ...signs].filter((part) => !isWithin(part, table))
      .forEach((part) => faults.push(`${part.name} at Seat ${index + 1} stands outside`));
  });
  expect(faults).toEqual([]);
  expect(Math.min(...seats.map(({ free }) => free.width))).toBeGreaterThan(50);
  expect(Math.min(moderatorFree.height, ...seats.map(({ free }) => free.height)))
    .toBeGreaterThan(17);
});

/** From more Seats on, hands raised by neighbours may lie on each other or on a picture. */
const mostSeatsWithClearHands = {
  "1280x720": 14, "1280x720 with the right drawer": 12, "1920x1080": 15,
};

test.each(supportedTables)("$seatCount Seats in $window: hands raised to speak lie beside their discs, larger than on them, and cover nothing", ({ seatCount, window }) => {
  const { table, covered } = tables[window];
  const { seats, moderatorPicture, moderatorHand, middle } = layoutOf(seatCount, window);
  const isAmple = seatCount <= mostSeatsWithClearHands[window];
  const hands = [...seats.map(({ hand }) => hand), moderatorHand]
    .map((place, index) => discIn(`hand ${index + 1}`, place));
  const written: Part[] = [
    { name: "middle", ...middle },
    { name: "controls", ...covered, left: table.width - covered.width, top: 0 },
    ...seats.flatMap((place) => [
      { name: "Markers", ...place.innerSide }, { name: "name", ...nameOf(place) },
      discIn("sign", place.voteInDeath),
    ]),
  ];
  const shown: Part[] = [
    { name: "picture of the Moderator", ...moderatorPicture },
    ...seats.flatMap((place) => [{ name: "picture", ...place.picture }, discOf(place)]),
  ];

  const faults = hands.flatMap((hand, index) => {
    const mustBeClear = isAmple ? [...written, ...shown, ...hands.slice(index + 1)] : written;
    const covering = mustBeClear.filter((part) => overlap(hand, part));
    const outside = isWithin(hand, table) ? [] : [{ name: "the edge" }];
    return [...covering, ...outside].map((part) => `${hand.name} and ${part.name}`);
  });

  expect(faults).toEqual([]);
  // the hand on a disc is less than half as high as that
  expect(hands[0].width).toBeGreaterThan(seats[0].disc.width / 2);
  const farthest = Math.max(...seats.map(({ hand, disc: { left, top, width } }) => {
    const [handAt, discAt] = [middleOf(hand), { x: left + width / 2, y: top + width / 2 }];
    return Math.hypot(handAt.x - discAt.x, handAt.y - discAt.y) - (hand.width + width) / 2;
  }));
  expect(farthest).toBeLessThan(35);
});

test.each(tablesOfEverySize)("$seatCount Seats in $window: a line of notes and a symbol lie apart in the picture, clear of the name and the disc", ({ seatCount, window }) => {
  const { seats } = layoutOf(seatCount, window);

  const faults = seats.flatMap((place, index) => {
    const { picture, noteLine, noteLineBesideSymbol, freeBesideNotes, free } = place;
    const taken = [discOf(place), { name: "name", ...nameOf(place) }];
    const lines = [noteLine, noteLineBesideSymbol].filter((line) => line !== undefined)
      .map((line) => ({ name: "notes", ...line }));
    const symbol = { name: "symbol", ...freeBesideNotes };
    const covering = [...lines, symbol].filter((part) =>
      !isWithinBox(part, picture) || taken.some((other) => overlap(part, other)));
    const isBeside = noteLineBesideSymbol !== undefined;
    const isSymbolCovered = isBeside && overlap(symbol, { name: "notes", ...noteLineBesideSymbol });
    const least = isBeside ? 14 : Math.min(free.width, free.height);
    const isSquashed = Math.min(symbol.width, symbol.height) < least;
    const isShrunk = isBeside && noteLineBesideSymbol.width < noteLine!.width - 18.01;
    return [
      ...covering.map(({ name }) => `${name} at Seat ${index + 1}`),
      ...(isSymbolCovered ? [`notes on the symbol at Seat ${index + 1}`] : []),
      ...(isSquashed ? [`squashed symbol at Seat ${index + 1}`] : []),
      ...(isShrunk ? [`short notes at Seat ${index + 1}`] : []),
    ];
  });
  expect(faults).toEqual([]);
});

function isWithinBox({ left, top, width, height }: Box, outer: Box): boolean {
  return isWithin({ left: left - outer.left, top: top - outer.top, width, height }, outer);
}

/** What else is told below or above the name may be covered by an Envelope for a moment. */
function nameLineOf(place: SeatPlace): Box {
  const name = nameOf(place);
  const height = 19;
  return {
    ...name, height, top: place.nameAt === "top" ? name.top : name.top + name.height - height,
  };
}

function isWithin({ left, top, width, height }: Box, table: Size): boolean {
  return left >= -rounding && top >= -rounding
    && left + width <= table.width + rounding && top + height <= table.height + rounding;
}

test.each([
  { seatCount: 5, window: "1280x720", least: 160 },
  { seatCount: 20, window: "1280x720", least: 108 },
  { seatCount: 20, window: "1280x720 with the right drawer", least: 84 },
  { seatCount: 20, window: "1920x1080", least: 176 },
] as const)("$seatCount Seats in $window have pictures at least $least px wide", ({ seatCount, window, least }) => {
  const { seats } = layoutOf(seatCount, window);

  const widths = new Set(seats.map(({ picture }) => picture.width));
  expect(widths.size).toBe(1);
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(least);
});

test.each(seatCounts)("%i Seats stand clockwise around the middle, the first one at the top", (seatCount) => {
  const { table } = tables["1280x720"];
  const { seats } = layoutOf(seatCount, "1280x720");

  const [first] = seats;
  expect(first.picture.top).toBeCloseTo(0);
  expect(middleOf(first.picture).x).toBeCloseTo(table.width / 2);
  const angles = seats.map(({ picture }) => {
    const { x, y } = middleOf(picture);
    return (Math.atan2(y - table.height / 2, x - table.width / 2) * 180) / Math.PI;
  });
  const turns = angles.slice(1).map((angle, index) => (angle - angles[index] + 360) % 360);
  expect(turns.every((turn) => turn > 0)).toBe(true);
  expect(turns.reduce((sum, turn) => sum + turn, 0)).toBeLessThan(360);
});

test.each(supportedTables)("$seatCount Seats in $window: the Pointer hangs beside the disc of its Seat, and no other is as near", ({ seatCount, window }) => {
  const { seats } = layoutOf(seatCount, window);
  const discs = seats.map(discOf);

  const distances = seats.map(({ pointer }, index) => {
    const hanging = middleOf(pointer);
    const from = discs.map((disc) => {
      const { x, y } = middleOf(disc);
      return Math.hypot(x - hanging.x, y - hanging.y) - disc.radius!;
    });
    const others = from.filter((_, other) => other !== index);
    return { own: from[index], nearestOther: Math.min(...others, Infinity) };
  });
  expect(distances.filter(({ own, nearestOther }) => own >= nearestOther)).toEqual([]);
  expect(Math.max(...distances.map(({ own }) => own))).toBeLessThan(60);
});

test.each([
  { width: 400, height: 260 }, { width: 400, height: 60 }, { width: 30, height: 260 },
  { width: 1, height: 1 },
])("a table of $width x $height, too small for its Seats, still has a place for each of them", (table) => {
  const { seats, moderatorHand } = circleLayout(20, table, controls);

  expect(seats).toHaveLength(20);
  expect(seats.flatMap(({ picture, disc, hand }) => [picture, disc, hand])
    .concat(moderatorHand)
    .flatMap(({ left, top, width, height }) => [left, top, width, height])
    .every(Number.isFinite)).toBe(true);
});
