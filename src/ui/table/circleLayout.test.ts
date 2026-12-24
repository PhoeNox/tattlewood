// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import {
  centreInset, circleCentre, envelopeSize, moderatorCamera, pointerThickness, realisticCaptionHeight,
  seatPlace,
  type CameraPlace, type SeatPlace,
} from "./circleLayout";

interface Rectangle {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

const everySeatCount = Array.from({ length: 20 }, (_, index) => index + 1);

function tableOf(seatCount: number): SeatPlace[] {
  return Array.from({ length: seatCount }, (_, index) => seatPlace(index, seatCount));
}

function frameOf({ left, top, width }: CameraPlace): Rectangle {
  return { left, top, right: left + width, bottom: top + (width * 3) / 4 };
}

/** The name of a Role as wide as the layout allows it, on two lines. */
function roleOf({ left, top, space }: SeatPlace): Rectangle {
  return { left: left - space.labelWidth / 2, right: left + space.labelWidth / 2, top: top - 2, bottom: top + 2 };
}

/** The disc together with the name of a Role as wide as the layout allows it. */
function discOf({ left, top, space }: SeatPlace): Rectangle {
  const reach = Math.max(space.discSize, space.labelWidth) / 2;
  return { left: left - reach, right: left + reach, top: top - space.discSize / 2, bottom: top + space.discSize / 2 };
}

function captionOf({ left, top, space }: SeatPlace): Rectangle {
  const { side, gap, width } = space.caption;
  const fromDisc = space.discSize / 2 + gap;
  const column = { left: left - width / 2, right: left + width / 2 };
  const rows = { top: top - realisticCaptionHeight / 2, bottom: top + realisticCaptionHeight / 2 };
  if (side === "below") return { ...column, top: top + fromDisc, bottom: top + fromDisc + realisticCaptionHeight };
  if (side === "above") return { ...column, top: top - fromDisc - realisticCaptionHeight, bottom: top - fromDisc };
  if (side === "left") return { ...rows, left: left - fromDisc - width, right: left - fromDisc };
  return { ...rows, left: left + fromDisc, right: left + fromDisc + width };
}

/** From the tip to the other end, along the middle and both long sides. */
function pointOnPointer({ pointer }: SeatPlace, fromTip: number, aside = 0): Point {
  const radians = (pointer.angle * Math.PI) / 180;
  const along = pointer.length * (0.5 - fromTip);
  return {
    x: pointer.left + Math.cos(radians) * along - Math.sin(radians) * aside,
    y: pointer.top + Math.sin(radians) * along + Math.cos(radians) * aside,
  };
}

function outlineOfPointer(place: SeatPlace): Point[] {
  const tip = pointOnPointer(place, 0);
  const sides = [0.25, 0.5, 0.75, 1].flatMap((fromTip) => [-0.5, 0, 0.5]
    .map((share) => pointOnPointer(place, fromTip, share * pointerThickness)));
  return [tip, ...sides];
}

function distance({ x, y }: Point, { left, top, right, bottom }: Rectangle): number {
  return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
}

function overlap(a: Rectangle, b: Rectangle): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

const middleOfTable: Rectangle = {
  left: centreInset, top: centreInset, right: 100 - centreInset, bottom: 100 - centreInset,
};

test.each(everySeatCount)("with %i Seats every frame has the same size and lies on the table", (seatCount) => {
  const frames = [moderatorCamera, ...tableOf(seatCount).map(({ camera }) => camera)];

  expect(new Set(frames.map(({ width }) => width)).size).toBe(1);
  frames.map(frameOf).forEach(({ left, top, right, bottom }) => {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(100);
  });
});

test("the Moderator's frame stands at the top left of the table", () => {
  expect(moderatorCamera.left).toBeLessThan(2);
  expect(moderatorCamera.top).toBeLessThan(2);
});

test.each(everySeatCount)("with %i Seats frames, discs and captions overlap none of each other", (seatCount) => {
  const places = tableOf(seatCount);
  const things = [
    { name: "Moderator's frame", box: frameOf(moderatorCamera) },
    ...places.flatMap((place, index) => [
      { name: `frame of ${index}`, box: frameOf(place.camera) },
      { name: `disc of ${index}`, box: discOf(place) },
      { name: `caption of ${index}`, box: captionOf(place) },
    ]),
  ];

  const touching = things.flatMap((thing, index) => things.slice(index + 1)
    .filter((other) => overlap(thing.box, other.box) && !isOwnDiscAndCaption(thing.name, other.name))
    .map((other) => `${thing.name} and ${other.name}`));

  expect(touching).toEqual([]);
});

function isOwnDiscAndCaption(a: string, b: string): boolean {
  return a.split(" of ")[1] === b.split(" of ")[1] && [a, b].some((name) => name.startsWith("disc"));
}

test.each(everySeatCount)("with %i Seats captions and discs stay on the table and out of its middle", (seatCount) => {
  tableOf(seatCount).forEach((place) => {
    [captionOf(place), discOf(place)].forEach((box) => {
      expect(Math.min(box.left, box.top)).toBeGreaterThanOrEqual(0);
      expect(Math.max(box.right, box.bottom)).toBeLessThanOrEqual(100);
      expect(overlap(box, middleOfTable)).toBe(false);
    });
  });
});

test.each(everySeatCount)("with %i Seats the raised hand and the vote sign leave the corner for a symbol free", (seatCount) => {
  tableOf(seatCount).forEach(({ left, top, camera, space }) => {
    const frame = frameOf(camera);
    const [block, inline] = camera.symbolCorner.split(" ") as ["top" | "bottom", "left" | "right"];
    const corner = { x: frame[inline], y: frame[block] };
    [space.handAt, space.voteAt].forEach((sign) => {
      const toSign = Math.hypot(left + sign.x - corner.x, top + sign.y - corner.y);
      expect(toSign).toBeGreaterThan(camera.width / 2);
    });
  });
});

test.each([
  { tableWidth: 1064, smallest: 115 },
  { tableWidth: 704, smallest: 75 },
])("at 20 Seats a table $tableWidth px wide gives frames of at least $smallest px", ({ tableWidth, smallest }) => {
  const { camera } = seatPlace(0, 20);

  expect((camera.width * tableWidth) / 100).toBeGreaterThanOrEqual(smallest);
});

test.each(everySeatCount)("with %i Seats the first Seat stands on the top edge and the rest follow clockwise", (seatCount) => {
  const places = tableOf(seatCount);

  expect(places[0]?.top).toBeLessThan(20);
  const angles = places.map(({ left, top }) => (
    (Math.atan2(top - circleCentre.top, left - circleCentre.left) * 180) / Math.PI
  ));
  const turns = angles.map((angle, index) => {
    const next = angles[(index + 1) % seatCount] ?? angle;
    return (((next - angle) % 360) + 360) % 360;
  });
  expect(turns.reduce((sum, turn) => sum + turn, 0)).toBeCloseTo(seatCount === 1 ? 0 : 360);
});

test("signs on the disc hang on the side away from the middle line", () => {
  const sides = tableOf(5).map(({ left, space }) => [left >= circleCentre.left, space.outwardSide]);

  expect(sides.map(([isRight, side]) => (isRight ? "right" : "left") === side)).toEqual(Array(5).fill(true));
});

test("the caption of a Seat stands on the side of the disc towards the middle of the table", () => {
  const sides = tableOf(20).map(({ left, top, space }) => {
    const { side } = space.caption;
    if (side === "below") return top < 30;
    if (side === "above") return top > 70;
    if (side === "left") return left > 70;
    return left < 30;
  });

  expect(sides.every(Boolean)).toBe(true);
});

test.each(everySeatCount)("with %i Seats the Pointer covers nothing at any Seat, nor the middle", (seatCount) => {
  const places = tableOf(seatCount);
  const discs = places.map(({ left, top, space }) => ({ x: left, y: top, radius: space.discSize / 2 }));
  const obstacles = [
    middleOfTable, frameOf(moderatorCamera),
    ...places.flatMap((place) => [captionOf(place), roleOf(place), frameOf(place.camera)]),
  ];

  places.flatMap(outlineOfPointer).forEach((point) => {
    expect(Math.min(...obstacles.map((box) => distance(point, box)))).toBeGreaterThan(0);
    expect(Math.min(...discs.map(({ x, y, radius }) => Math.hypot(point.x - x, point.y - y) - radius)))
      .toBeGreaterThan(0);
  });
});

test.each(everySeatCount)("with %i Seats the Pointer points at the disc of its Seat, and no other is as near to its tip", (seatCount) => {
  const places = tableOf(seatCount);

  places.forEach((place, index) => {
    const tip = pointOnPointer(place, 0);
    const end = pointOnPointer(place, 1);
    const fromTip = places.map(({ left, top }) => Math.hypot(left - tip.x, top - tip.y));
    const own = fromTip[index] ?? Infinity;
    const others = fromTip.filter((_, other) => other !== index);

    expect(Math.hypot(place.left - end.x, place.top - end.y)).toBeCloseTo(own + place.pointer.length);
    expect(own).toBeLessThan(Math.min(Infinity, ...others) - 2);
  });
});

test.each([1064, 704, 634, 600])("a table %i px wide keeps \"Dorfbewohner?\" legible on one line of its label", (tableWidth) => {
  const { labelWidth, labelFontSize, labelPadding } = seatPlace(0, 20).space;
  const widthPerFontSize = 5.92;
  const smallestLegible = 9;
  const fontSize = (labelFontSize * tableWidth) / 100;

  expect(fontSize).toBeGreaterThanOrEqual(smallestLegible);
  expect(labelFontSize * widthPerFontSize + 2 * labelPadding).toBeLessThanOrEqual(labelWidth);
});

test.each(everySeatCount)("with %i Seats the Moderator's frame stands further from the next one than the Players' from each other", (seatCount) => {
  const lefts = tableOf(seatCount)
    .filter(({ space }) => space.caption.side === "below")
    .map(({ camera }) => camera.left)
    .toSorted((a, b) => a - b);
  const gaps = [moderatorCamera.left, ...lefts].slice(0, -1)
    .map((left, index) => (lefts[index] ?? Infinity) - left - moderatorCamera.width);
  const [besideModerator, ...betweenPlayers] = gaps;

  expect(besideModerator).toBeGreaterThan(1.5 * Math.max(0, ...betweenPlayers));
});

test.each(everySeatCount)("with %i Seats the raised hand and the vote sign sit on corners of the frame nearest to the disc", (seatCount) => {
  tableOf(seatCount).forEach(({ left, top, camera, space }) => {
    const height = camera.width * 0.75;
    const corners = [camera.left, camera.left + camera.width].flatMap((x) =>
      [camera.top, camera.top + height].map((y) => ({ x: x - left, y: y - top })),
    );
    const nearestDistance = Math.min(...corners.map(({ x, y }) => Math.hypot(x, y)));

    expect(Math.hypot(space.handAt.x, space.handAt.y)).toBeCloseTo(nearestDistance);
    expect(corners.some(({ x, y }) => Math.abs(x - space.handAt.x) + Math.abs(y - space.handAt.y) < 1e-9)).toBe(true);
    expect(corners.some(({ x, y }) => Math.abs(x - space.voteAt.x) + Math.abs(y - space.voteAt.y) < 1e-9)).toBe(true);
    expect(space.voteAt).not.toEqual(space.handAt);
  });
});

function envelopeOf({ envelope: { left, top } }: SeatPlace): Rectangle {
  const [halfWidth, halfHeight] = [envelopeSize.width / 2, envelopeSize.height / 2];
  return { left: left - halfWidth, right: left + halfWidth, top: top - halfHeight, bottom: top + halfHeight };
}

test.each(everySeatCount)("with %i Seats an Envelope rests at its Seat, clear of every disc, of its own caption and of the middle", (seatCount) => {
  const places = tableOf(seatCount);
  const discs = places.map(discOf);

  places.forEach((place, index) => {
    const envelope = envelopeOf(place);
    const obstacles = [...discs, captionOf(place), middleOfTable];
    const middle = { x: place.envelope.left, y: place.envelope.top };
    const toDiscs = discs.map((disc) => distance(middle, disc));

    expect(obstacles.filter((obstacle) => overlap(envelope, obstacle))).toEqual([]);
    expect(envelope.top).toBeGreaterThan(0);
    expect(envelope.bottom).toBeLessThan(100);
    expect(toDiscs[index]).toBe(Math.min(...toDiscs));
  });
});
