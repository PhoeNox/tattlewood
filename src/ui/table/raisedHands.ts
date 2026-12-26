// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PlacedSeat, PlacedTable } from "./circleLayout";
import {
  along, boxOf, distance, reachOf, squareAround, touches, turned, turnsFromInwards, type Box,
  type Disc, type Position, type Rectangle,
} from "./tableGeometry";

/** For a hand raised to speak. */
export interface HandPlace extends Box {
  /** In degrees clockwise from upright, so that the fingers point to the middle of the table. */
  readonly angle: number;
}

/** A table on which all else has its place. */
interface FilledTable extends PlacedTable {
  /** The signs of a vote after death. */
  readonly votesInDeath: readonly Disc[];
  /** The room for what is written there. */
  readonly middle: Rectangle;
}

/** What a hand is not to cover. */
interface Obstacles {
  readonly boxes: readonly Rectangle[];
  readonly discs: readonly Disc[];
  /** Whether the hands placed before are among them. */
  readonly areHandsIn: boolean;
}

/**
 * Across, for each pixel of the disc. The first size with which all hands raised at once cover
 * nothing counts; each is larger than the hand that a disc shows in a Vote.
 */
const handPerDisc = [0.6, 0.56, 0.52];
/** Of a disc at a table without Seats. */
const usualDiscRadius = 54;
const gap = 2;
/** The arrow of a Nomination passes there. */
const gapBesideMiddle = 6;
const stepsFromDisc = [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30];
/** To the own disc than to any other. */
const clearlyNearer = 12;
const rounding = 1e-6;

/**
 * Each hand is as near to the disc and as straight ahead of it as it finds room, that of the
 * Moderator likewise at the picture. At a crowded table they lie on a picture, on a disc or on each
 * other rather than on something written.
 */
export function raisedHandsAt(table: FilledTable): { hands: Disc[]; moderatorHand: Disc } {
  const written = writtenAt(table);
  const pictures = picturesAt(table);
  const discs = table.seats.map(({ disc }) => disc);
  const everything: Obstacles = { boxes: [...written, ...pictures], discs, areHandsIn: true };
  const inCrowd: Obstacles[] = [
    { boxes: written, discs, areHandsIn: true },
    { boxes: written, discs: [], areHandsIn: true },
    { boxes: written, discs: [], areHandsIn: false },
    // for a table too small for anything
    { boxes: [], discs: [], areHandsIn: false },
  ];
  const discRadius = table.seats[0]?.disc.radius ?? usualDiscRadius;
  const radii = handPerDisc.map((share) => discRadius * share);
  for (const radius of radii) {
    const hands = handsClearOf([everything], table, radius);
    const isComplete = hands.length === table.seats.length + 1;
    if (isComplete) return ownedHands(hands);
  }
  const smallest = Math.min(...radii);
  const hands = handsClearOf([everything, ...inCrowd], table, smallest);
  return ownedHands(hands);
}

export function pointingTo(middle: Position, hand: Disc): HandPlace {
  const square = squareAround(hand);
  const fromRight = Math.atan2(middle.y - hand.y, middle.x - hand.x);
  return { ...boxOf(square), angle: (fromRight * 180) / Math.PI + 90 };
}

function ownedHands([moderatorHand, ...hands]: readonly Disc[]) {
  return { hands, moderatorHand };
}

/**
 * Each hand at its best place that is clear of the first of these obstacles, or else of the next
 * ones. Ends ahead of the first hand without such a place.
 */
function handsClearOf(
  obstacles: readonly Obstacles[], table: FilledTable, radius: number,
): Disc[] {
  const hands: Disc[] = [];
  for (const places of placesOfHands(table, radius)) {
    const hand = firstClear(places, obstacles, hands);
    if (hand === undefined) break;
    hands.push(hand);
  }
  return hands;
}

function firstClear(
  places: readonly Disc[], obstacles: readonly Obstacles[], hands: readonly Disc[],
): Disc | undefined {
  for (const { boxes, discs, areHandsIn } of obstacles) {
    const round = areHandsIn ? [...discs, ...hands] : discs;
    const clear = places.find((place) => isClear(place, boxes, round));
    if (clear !== undefined) return clear;
  }
  return undefined;
}

/**
 * For the Moderator and then for each Seat, the best place first and none beyond the table, unless
 * that has no room for the hand at all.
 */
function placesOfHands(
  { seats, moderatorPicture, middle, width, height }: FilledTable, radius: number,
): Disc[][] {
  const isWithin = ({ x, y }: Disc) => Math.min(x, y, width - x, height - y) >= radius;
  return [
    placesAt(moderatorPicture, middle, radius),
    ...seats.map((seat) => placesBeside(seat, seats, radius)),
  ].map((places) => {
    const within = places.filter(isWithin);
    return within.length > 0 ? within : places;
  });
}

/** First those that leave no doubt whose hand it is. */
function placesBeside(
  { disc, inwards }: PlacedSeat, seats: readonly PlacedSeat[], radius: number,
): Disc[] {
  const nearest = disc.radius + gap + radius + rounding;
  const others = seats.filter((seat) => seat.disc !== disc);
  const places = stepsFromDisc.flatMap((further) => turnsFromInwards.map((turn) => {
    const direction = turned(inwards, turn);
    const place = { ...along(disc, direction, nearest + further), radius };
    const isUnmistakable = others.every((other) =>
      distance(place, other.disc) >= nearest + further + clearlyNearer);
    return { place, isUnmistakable };
  }));
  return places
    .toSorted((a, b) => Number(b.isUnmistakable) - Number(a.isUnmistakable))
    .map(({ place }) => place);
}

/** The first one, for a crowded table, lies on the picture, in the corner towards the middle. */
function placesAt(picture: Rectangle, middle: Position, radius: number): Disc[] {
  const length = distance(picture, middle);
  const inwards = { x: (middle.x - picture.x) / length, y: (middle.y - picture.y) / length };
  const around = 2 * (radius + gap + rounding);
  const size = { width: picture.width + around, height: picture.height + around };
  const outside = turnsFromInwards.map((turn) => {
    const direction = turned(inwards, turn);
    const reach = reachOf(size, direction);
    return { ...along(picture, direction, reach), radius };
  });
  const corner = {
    x: picture.x + picture.width / 2 - radius, y: picture.y + picture.height / 2 - radius, radius,
  };
  return [corner, ...outside];
}

function writtenAt({ seats, votesInDeath, middle, controls }: FilledTable): Rectangle[] {
  const around = 2 * (gapBesideMiddle - gap);
  const roomInMiddle = {
    ...middle, width: middle.width + around, height: middle.height + around,
  };
  const atSeats = seats.flatMap(({ name, innerSide }) => [name, innerSide]);
  return [roomInMiddle, controls, ...atSeats, ...votesInDeath.map(squareAround)];
}

function picturesAt({ seats, moderatorPicture }: FilledTable): Rectangle[] {
  return [moderatorPicture, ...seats.map(({ picture }) => picture)];
}

function isClear(hand: Disc, boxes: readonly Rectangle[], discs: readonly Disc[]): boolean {
  return discs.every((disc) => distance(hand, disc) >= hand.radius + disc.radius + gap)
    && boxes.every((box) => !touches(hand, box, gap));
}
