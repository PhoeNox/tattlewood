// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import {
  circleLayout, nameHeight, pointerSize,
  type Box, type CircleLayout, type Point, type SeatPlace, type Size,
} from "./circleLayout";

const nothing: Size = { width: 0, height: 0 };
const controls: Size = { width: 130, height: 54 };

/** What the tabs and at most one drawer leave of a window, and what the controls cover of it. */
const tables = {
  "1280x720": { table: { width: 1196, height: 704 }, covered: controls },
  "1280x720 with the left drawer": { table: { width: 876, height: 704 }, covered: controls },
  "1280x720 with the right drawer": { table: { width: 876, height: 704 }, covered: nothing },
  "1366x768": { table: { width: 1282, height: 752 }, covered: controls },
  "1024x768": { table: { width: 940, height: 752 }, covered: controls },
  "1600x900": { table: { width: 1516, height: 884 }, covered: controls },
  "1600x900 with the left drawer": { table: { width: 1196, height: 884 }, covered: controls },
  "2560x1440": { table: { width: 2476, height: 1424 }, covered: controls },
  "1920x1080": { table: { width: 1836, height: 1064 }, covered: controls },
  "1920x1080 with the left drawer": { table: { width: 1516, height: 1064 }, covered: controls },
  "1920x1080 with the right drawer": { table: { width: 1516, height: 1064 }, covered: nothing },
};
type Window = keyof typeof tables;

const everySeatCount = Array.from({ length: 20 }, (_, index) => index + 1);
const windows = Object.keys(tables) as Window[];
const everyTable = everySeatCount
  .flatMap((seatCount) => windows.map((window) => ({ seatCount, window })));

function layoutOf(seatCount: number, window: Window): CircleLayout {
  const { table, covered } = tables[window];
  return circleLayout(seatCount, table, covered);
}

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

/** As a row of discs, from the tip to the other end. */
function pointerParts({ pointer: { left, top, angle } }: SeatPlace): Part[] {
  const radians = (angle * Math.PI) / 180;
  const size = pointerSize.height;
  const reach = (pointerSize.width - size) / 2;
  return [reach, 0, -reach].map((along) => disc("Pointer", {
    left: left + Math.cos(radians) * along, top: top + Math.sin(radians) * along,
  }, size));
}

function discOf(place: SeatPlace): Part {
  return discIn("disc", place.disc);
}

function discIn(name: string, { left, top, width }: Box): Part {
  return disc(name, { left: left + width / 2, top: top + width / 2 }, width);
}

test.each(everyTable)("$seatCount Seats in $window: nothing covers anything else", ({ seatCount, window }) => {
  const { table, covered } = tables[window];
  const { seats, moderatorPicture, moderatorFree, middle, envelopeWidth } = layoutOf(seatCount, window);
  const fixed: Part[] = [
    { name: "picture of the Moderator", ...moderatorPicture },
    { name: "middle", ...middle },
    { name: "controls", ...covered, left: table.width - covered.width, top: 0 },
  ];
  const partsOf = seats.map((place) => {
    const { picture, innerSide, hand, vote, free, envelope } = place;
    const envelopeHeight = (envelopeWidth * 2) / 3;
    return {
      solid: [{ name: "picture", ...picture }, discOf(place), { name: "Markers", ...innerSide }],
      passing: pointerParts(place),
      name: { name: "name", ...nameOf(place) },
      signs: [discIn("hand", hand), discIn("vote", vote)],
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
    [...solid, ...passing, ...signs].forEach((part) => check(index, part, [...elsewhere, ...fixed]));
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

/** What else is told below or above the name may be covered by an Envelope for a moment. */
function nameLineOf(place: SeatPlace): Box {
  const name = nameOf(place);
  const height = 19;
  return { ...name, height, top: place.nameAt === "top" ? name.top : name.top + name.height - height };
}

function isWithin({ left, top, width, height }: Box, table: Size): boolean {
  return left >= -rounding && top >= -rounding
    && left + width <= table.width + rounding && top + height <= table.height + rounding;
}

test.each([
  { seatCount: 5, window: "1280x720", least: 160 },
  { seatCount: 10, window: "1280x720", least: 160 },
  { seatCount: 15, window: "1280x720", least: 116 },
  { seatCount: 20, window: "1280x720", least: 108 },
  { seatCount: 5, window: "1280x720 with the left drawer", least: 114 },
  { seatCount: 20, window: "1280x720 with the left drawer", least: 84 },
  { seatCount: 20, window: "1280x720 with the right drawer", least: 84 },
  { seatCount: 20, window: "1920x1080", least: 176 },
  { seatCount: 20, window: "1920x1080 with the left drawer", least: 156 },
] as const)("$seatCount Seats in $window have pictures at least $least px wide", ({ seatCount, window, least }) => {
  const { seats } = layoutOf(seatCount, window);

  const widths = new Set(seats.map(({ picture }) => picture.width));
  expect(widths.size).toBe(1);
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(least);
});

test.each(everySeatCount)("%i Seats stand clockwise around the middle, the first one at the top", (seatCount) => {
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

test.each(everyTable)("$seatCount Seats in $window: the Pointer points at the disc of its Seat, and no other is as near to its tip", ({ seatCount, window }) => {
  const { seats } = layoutOf(seatCount, window);
  const discs = seats.map(discOf).map(middleOf);

  seats.forEach(({ pointer }, index) => {
    const radians = (pointer.angle * Math.PI) / 180;
    const ahead = (length: number) => ({
      x: pointer.left + Math.cos(radians) * length, y: pointer.top + Math.sin(radians) * length,
    });
    const own = discs[index];
    const hit = ahead(Math.hypot(own.x - pointer.left, own.y - pointer.top));
    expect(Math.hypot(hit.x - own.x, hit.y - own.y)).toBeCloseTo(0);
    const tip = ahead(pointerSize.width / 2);
    const [nearest] = discs.toSorted((a, b) =>
      Math.hypot(a.x - tip.x, a.y - tip.y) - Math.hypot(b.x - tip.x, b.y - tip.y));
    expect(nearest).toBe(own);
  });
});

test.each([4, 8, 12, 16, 20])("%i Seats at a very narrow table keep pictures and discs apart that can be told", (seatCount) => {
  const { seats } = circleLayout(seatCount, { width: 396, height: 584 }, controls);

  const parts = seats.map((place) => [{ name: "picture", ...place.picture }, discOf(place)]);
  const covered = parts.flatMap((own, index) => {
    const others = parts.slice(index + 1).flat();
    return own.filter((part) => others.some((other) => overlap(part, other)));
  });
  expect(covered).toEqual([]);
  expect(seats[0].picture.width).toBeGreaterThan(50);
});

test.each(everySeatCount)("%i Seats: a raised hand and a vote never stand at the same place, however narrow the table is", (seatCount) => {
  const widths = [396, 507, 620, 716, 827, 1196];

  const shared = widths.flatMap((width) => {
    const { seats } = circleLayout(seatCount, { width, height: 584 }, controls);
    return seats.filter(({ hand, vote }) => hand.left === vote.left && hand.top === vote.top);
  });
  expect(shared).toEqual([]);
});

test("a table too small for its Seats still has a place for each of them", () => {
  const { seats } = circleLayout(20, { width: 400, height: 260 }, controls);

  expect(seats).toHaveLength(20);
  expect(seats.flatMap(({ picture, disc }) => [picture, disc])
    .flatMap(({ left, top, width, height }) => [left, top, width, height])
    .every(Number.isFinite)).toBe(true);
});

test("before anyone is seated there is room in the middle, clear of the Moderator's picture", () => {
  const { seats, middle, moderatorPicture } = layoutOf(0, "1280x720");

  expect(seats).toEqual([]);
  expect(overlap({ name: "", ...middle }, { name: "", ...moderatorPicture })).toBe(false);
  expect(middle.width).toBeGreaterThan(250);
});

test("an inner side may lie on something else only at a table crowded with Seats", () => {
  const roomy = layoutOf(20, "1280x720");
  const crowded = circleLayout(16, { width: 396, height: 584 }, controls);
  const tooSmall = circleLayout(20, { width: 400, height: 260 }, controls);

  expect(roomy.seats.filter(({ innerSide }) => innerSide.mayCover)).toEqual([]);
  expect(crowded.seats.filter(({ innerSide }) => !innerSide.mayCover)).toEqual([]);
  expect(tooSmall.seats.filter(({ innerSide }) => !innerSide.mayCover)).toEqual([]);
});
