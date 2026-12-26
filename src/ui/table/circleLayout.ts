// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { freePart, nameHeight, nameLineHeight, notesIn } from "./pictureParts";
import { pointingTo, raisedHandsAt, type HandPlace } from "./raisedHands";
import {
  along, boxOf, distance, overlap, reachOf, squareAround, touches, turned, turnsFromInwards,
  type Box, type Direction, type Disc, type Point, type Position, type Rectangle, type Size,
} from "./tableGeometry";

/**
 * Where everything around the table stands and how large it is, in pixels from the top left corner
 * of the table.
 *
 * The Seats stand on an ellipse, clockwise from the top. The outermost thing at a Seat is its
 * picture, with the name along the edge away from the middle. Then comes its disc, which reaches a
 * little over the picture, and towards the middle its inner side, for Markers. The Moderator's
 * picture has the top left corner.
 *
 * The pictures are the largest ones with which nothing touches anything else. Where the top and
 * the bottom of the ellipse are too crowded for them, its sides become straighter.
 */

/** Where an arrow to or from a Seat ends. */
export interface ArrowEnd extends Point {
  /** From there to the Seat, in degrees clockwise from the right. */
  readonly angle: number;
}

/** What stands there begins at the disc. */
export interface InnerSide extends Box {
  readonly from: "top" | "middle" | "bottom";
  readonly align: "left" | "center" | "right";
  /** At a table crowded with Seats it may lie on another Seat or on the middle. */
  readonly mayCover: boolean;
}

export interface SeatPlace {
  readonly picture: Box;
  /** The edge of the picture along which the name stands. */
  readonly nameAt: "top" | "bottom";
  readonly disc: Box;
  readonly innerSide: InnerSide;
  /** For the sign of a hand raised as a vote, on the edge of the disc. */
  readonly vote: Box;
  /** For the sign of a vote after death, likewise. */
  readonly voteInDeath: Box;
  /**
   * On the inner side, beside the disc. The Pointer may hang there as well, since no hand is raised
   * to speak while it is at the table.
   */
  readonly hand: HandPlace;
  /** Where the Pointer hangs while it is at the Seat. */
  readonly pointer: Box;
  /** Between the inner side and the middle of the table, for an arrow to another Seat. */
  readonly arrowStart: ArrowEnd;
  /** For one that points at this Seat, one or two that have room for its head if there is any. */
  readonly arrowTips: readonly ArrowEnd[];
  /** Along the name in the picture, for another line that the disc does not cover, if it fits. */
  readonly noteLine?: Box;
  /** What a symbol in the picture leaves of it. */
  readonly noteLineBesideSymbol?: Box;
  /** The largest part of the picture that neither the name plate nor the disc covers. */
  readonly free: Box;
  /** For a symbol while the line beside it is in use as well. */
  readonly freeBesideNotes: Box;
  /** The middle of an Envelope as it sets out or arrives, over the picture. */
  readonly envelope: Point;
}

export interface CircleLayout {
  readonly moderatorPicture: Box;
  /** The part of the picture that the name plate leaves. */
  readonly moderatorFree: Box;
  readonly moderatorHand: HandPlace;
  /** Clear of all else, for what is written in the middle of the table. */
  readonly middle: Box;
  readonly envelopeWidth: number;
  readonly seats: readonly SeatPlace[];
}

/** As large as a picture is sent to a table of few Seats. To a fuller one it is sent smaller. */
const widestPicture = 240;
const narrowestPicture = 40;
const pictureStep = 2;
const pictureHeightPerWidth = 3 / 4;
/** The Moderator's picture is larger, so that it is told apart from the Players'. */
const moderatorPerPicture = 1.1;

const largestDisc = 108;
const discPerPicture = 0.74;
/** As much of a disc lies over the picture, unless it would cover the name. */
const discOverPicture = 0.16;

/** For two Markers. */
const innerSideHeight = 43;
const widestInnerSide = 104;
const innerSidePerPicture = 0.86;

/** For the raised hand and the sign for a vote. */
const largestSign = 26;
const signPerDisc = 0.36;
/** Of the Pointer, which hangs upright like a lantern. */
const narrowestPointer = 18;
const pointerPerDisc = 0.2;
const pointerHeightPerWidth = 1.44;
const envelopePerPicture = 0.3;

interface Demand {
  readonly middle: Size;
  readonly narrowestPicture: number;
  /**
   * The Seats stand below the Moderator's picture and the controls. Markers, signs and the Pointer
   * may lie on something else, but no picture or disc does.
   */
  readonly isCrowded?: boolean;
}

/** The first one that can be met counts. A table in a window of 1280x720 always meets the first. */
const smallMiddle: Size = { width: 120, height: 80 };
const demands: readonly Demand[] = [
  { middle: { width: 250, height: 170 }, narrowestPicture: 80 },
  { middle: smallMiddle, narrowestPicture: 60 },
  { middle: smallMiddle, narrowestPicture, isCrowded: true },
];
/** Longer lines are hard to read. */
const widestMiddle = 560;
/** A higher room leaves some of its height to the arrow. */
const ampleMiddleHeight = 220;
const roomForArrow = 14;

const farthestPointer = 40;

/** The superellipse with the exponent 2 is an ellipse; a larger one has straighter sides. */
const exponents = [2, 2.3, 2.6, 3];
/** The curve is measured in this many straight pieces. */
const curvePieces = 240;

const gaps = {
  pictures: 5, discs: 3, innerSides: 2, moderator: 6, controls: 4, pointer: 2, middle: 6,
};

export const gapBeforeMiddle = gaps.middle;
export const widthOfArrowHead = 10;

export interface PlacedSeat {
  /** Towards the middle of the table, at a right angle to the ellipse. */
  readonly inwards: Direction;
  readonly picture: Rectangle;
  readonly name: Rectangle;
  readonly disc: Disc;
  readonly innerSide: Rectangle;
}

/** What stands at a disc once all Seats have their places. */
interface Additions {
  readonly vote: Disc;
  readonly voteInDeath: Disc;
  readonly pointer: Rectangle;
}

export interface PlacedTable extends Size {
  readonly middle: Position;
  readonly moderatorPicture: Rectangle;
  readonly controls: Rectangle;
  readonly seats: readonly PlacedSeat[];
}

/**
 * The controls of the page take a corner of the given size at the top right of the table. Where
 * no demand can be met, the narrowest pictures are taken all the same and may touch each other.
 */
export function circleLayout(seatCount: number, table: Size, controls: Size): CircleLayout {
  for (const demand of demands) {
    for (let width = widestPicture; width >= demand.narrowestPicture; width -= pictureStep) {
      for (const exponent of exponents) {
        const placed = placedTable(seatCount, table, controls, width, exponent, demand.isCrowded);
        const layout = completedLayout(placed, demand);
        if (layout !== undefined) return layout;
      }
    }
  }
  const straightest = Math.max(...exponents);
  const placed = placedTable(seatCount, table, controls, narrowestPicture, straightest, true);
  const additions = placed.seats.map((seat) => additionsInCrowd(seat, placed));
  return completed(placed, additions, smallMiddle, true);
}

/** Unless it does not meet the demand. */
function completedLayout(placed: PlacedTable, demand: Demand): CircleLayout | undefined {
  const { seats } = placed;
  const isCrowded = demand.isCrowded ?? false;
  if (!isClear(placed, isCrowded)) return undefined;
  const additions = isCrowded
    ? seats.map((seat) => additionsInCrowd(seat, placed))
    : seats.flatMap((seat) => additionsTo(seat, placed) ?? []);
  if (additions.length < seats.length) return undefined;
  const room = roomInMiddle(placed, isCrowded ? [] : additions, demand);
  return room && completed(placed, additions, room, isCrowded);
}

function placedTable(
  seatCount: number, table: Size, controls: Size, width: number, exponent: number,
  isCrowded = false,
): PlacedTable {
  const picture = { width, height: width * pictureHeightPerWidth };
  const moderator = {
    width: picture.width * moderatorPerPicture, height: picture.height * moderatorPerPicture,
  };
  const top = isCrowded ? Math.max(moderator.height, controls.height) + gaps.moderator : 0;
  const middle = { x: table.width / 2, y: (top + table.height) / 2 };
  const reach = {
    x: Math.max(1, middle.x - picture.width / 2),
    y: Math.max(1, middle.y - top - picture.height / 2),
  };
  return {
    ...table,
    middle,
    moderatorPicture: { x: moderator.width / 2, y: moderator.height / 2, ...moderator },
    controls: { x: table.width - controls.width / 2, y: controls.height / 2, ...controls },
    seats: standsOnEllipse(seatCount, middle, reach, exponent)
      .map(({ stand, inwards }) => placedSeat(stand, inwards, picture)),
  };
}

/** Equally far apart along the curve, clockwise from the top. */
function standsOnEllipse(
  count: number, middle: Position, reach: Position, exponent: number,
): { stand: Position; inwards: Direction }[] {
  const curve = Array.from({ length: curvePieces + 1 }, (_, index) => {
    const turn = (index / curvePieces) * 2 * Math.PI;
    return {
      x: signedPower(Math.sin(turn), 2 / exponent) * reach.x,
      y: -signedPower(Math.cos(turn), 2 / exponent) * reach.y,
    };
  });
  const lengths = [0];
  for (let index = 1; index < curve.length; index += 1) {
    lengths.push(lengths[index - 1] + distance(curve[index - 1], curve[index]));
  }
  return Array.from({ length: count }, (_, index) => {
    const wanted = (index / count) * lengths[curvePieces];
    const after = Math.max(1, lengths.findIndex((length) => length >= wanted));
    const [from, to] = [curve[after - 1], curve[after]];
    const share = (wanted - lengths[after - 1]) / (lengths[after] - lengths[after - 1]);
    const x = from.x + (to.x - from.x) * share;
    const y = from.y + (to.y - from.y) * share;
    const slope = {
      x: signedPower(x / reach.x, exponent - 1) / reach.x,
      y: signedPower(y / reach.y, exponent - 1) / reach.y,
    };
    const steepness = Math.hypot(slope.x, slope.y);
    return {
      stand: { x: middle.x + x, y: middle.y + y },
      inwards: { x: -slope.x / steepness, y: -slope.y / steepness },
    };
  });
}

function signedPower(value: number, exponent: number): number {
  return Math.sign(value) * Math.abs(value) ** exponent;
}

function placedSeat(stand: Position, inwards: Direction, size: Size): PlacedSeat {
  const picture = { ...stand, ...size };
  const fromPictureToName = (size.height - nameHeight) / 2;
  const isNameAtTop = inwards.y > 0.02;
  const name = {
    x: stand.x,
    y: stand.y + (isNameAtTop ? -fromPictureToName : fromPictureToName),
    width: size.width,
    height: nameHeight,
  };

  const diameter = Math.min(largestDisc, size.width * discPerPicture);
  const radius = diameter / 2;
  const nearest = reachOf(size, inwards) + radius - diameter * discOverPicture;
  const toDisc = firstDistance(nearest, (tried) => {
    const disc = { ...along(stand, inwards, tried), radius };
    return !touches(disc, name);
  });
  const disc = { ...along(stand, inwards, toDisc), radius };

  const innerSize = {
    width: Math.min(widestInnerSide, size.width * innerSidePerPicture), height: innerSideHeight,
  };
  const toInnerSide = firstDistance(toDisc + radius, (tried) => {
    const innerSide = { ...along(stand, inwards, tried), ...innerSize };
    return !touches(disc, innerSide, gaps.discs) && !overlap(innerSide, picture, gaps.innerSides);
  });
  const innerSide = { ...along(stand, inwards, toInnerSide), ...innerSize };
  return { inwards, picture, name, disc, innerSide };
}

function isClear(
  { seats, moderatorPicture, controls }: PlacedTable, isCrowded: boolean,
): boolean {
  const isClearOfCorners = ({ picture, disc, innerSide }: PlacedSeat) =>
    !overlap(picture, moderatorPicture, gaps.moderator)
    && !overlap(picture, controls, gaps.controls)
    && [moderatorPicture, controls].every((corner) => !touches(disc, corner, gaps.discs)
      && (isCrowded || !overlap(innerSide, corner, gaps.innerSides)));
  return seats.every((seat) => isClearOfCorners(seat) && seats.every((other) => other === seat
    || (areApart(seat, other) && (isCrowded || isInnerSideClear(seat, other)))));
}

function areApart(seat: PlacedSeat, other: PlacedSeat): boolean {
  return !overlap(seat.picture, other.picture, gaps.pictures)
    && !touches(seat.disc, other.picture, gaps.discs)
    && distance(seat.disc, other.disc) >= seat.disc.radius + other.disc.radius + gaps.discs;
}

function isInnerSideClear({ innerSide }: PlacedSeat, other: PlacedSeat): boolean {
  return !overlap(innerSide, other.innerSide, gaps.innerSides)
    && !overlap(innerSide, other.picture, gaps.innerSides)
    && !touches(other.disc, innerSide, gaps.innerSides);
}

/** Clear of all else, unless there is no such place for one of them. */
function additionsTo(seat: PlacedSeat, table: PlacedTable): Additions | undefined {
  const corners = cornersOf(seat);
  const [vote, voteInDeath] = freeOf(corners, seat, table);
  if (voteInDeath === undefined) return undefined;
  const pointer = pointerAt(seat, table, [vote, voteInDeath]);
  return pointer && { vote, voteInDeath, pointer };
}

/** Whatever else stands there. */
function additionsInCrowd(seat: PlacedSeat, table: PlacedTable): Additions {
  const corners = cornersOf(seat);
  const free = freeOf(corners, seat, table);
  const covered = corners.filter((corner) => !free.includes(corner));
  const [vote, voteInDeath] = [...free, ...covered];
  const pointer = pointerAt(seat, table, [vote, voteInDeath])
    ?? pointerBeside(seat, seat.inwards, 0);
  return { vote, voteInDeath, pointer };
}

/** The corners clear of names, Markers, other Seats, the Moderator's picture and the controls. */
function freeOf(
  corners: readonly Disc[], seat: PlacedSeat, { seats, moderatorPicture, controls }: PlacedTable,
): Disc[] {
  const foreign = seats.filter((other) => other !== seat)
    .flatMap((other) => [other.picture, squareAround(other.disc)]);
  const innerSides = seats.map(({ innerSide }) => innerSide);
  const obstacles = [seat.name, ...innerSides, ...foreign, moderatorPicture, controls];
  return corners
    .filter((corner) => obstacles.every((obstacle) => !touches(corner, obstacle)));
}

/** Where a sign can stand on the edge of the disc, the farthest from the middle first. */
function cornersOf({ disc, inwards }: PlacedSeat): Disc[] {
  const toCorner = disc.radius * Math.SQRT1_2;
  const radius = Math.min(largestSign / 2, disc.radius * signPerDisc);
  return [-1, 1].flatMap((x) => [-1, 1].map((y) => ({ x, y })))
    .toSorted((a, b) => (a.x - b.x) * inwards.x + (a.y - b.y) * inwards.y)
    .map(({ x, y }) => ({ x: disc.x + x * toCorner, y: disc.y + y * toCorner, radius }));
}

/** As near to the disc as anywhere around it, unless there is room only far from it. */
function pointerAt(
  seat: PlacedSeat, table: PlacedTable, signs: readonly Disc[],
): Rectangle | undefined {
  for (let gap = gaps.pointer; gap <= farthestPointer; gap += 1) {
    for (const turn of turnsFromInwards) {
      const direction = turned(seat.inwards, turn);
      const pointer = pointerBeside(seat, direction, gap);
      if (isPointerClear(pointer, seat, table, signs)) return pointer;
    }
  }
  return undefined;
}

function isPointerClear(
  pointer: Rectangle, { disc }: PlacedSeat, { seats, moderatorPicture, controls }: PlacedTable,
  signs: readonly Disc[],
): boolean {
  const isOwnNearest = seats.every((seat) =>
    seat.disc === disc || distance(pointer, seat.disc) > distance(pointer, disc));
  return isOwnNearest
    && [moderatorPicture, controls].every((corner) => !overlap(pointer, corner, gaps.pointer))
    && signs.every((sign) => !touches(sign, pointer, gaps.pointer))
    && seats.every(({ picture, innerSide, disc: other }) =>
      !overlap(pointer, picture, gaps.pointer) && !overlap(pointer, innerSide, gaps.pointer)
      && !touches(other, pointer, gaps.pointer));
}

/** On this side of the disc. */
function pointerBeside({ disc }: PlacedSeat, direction: Direction, gap: number): Rectangle {
  const size = pointerSizeBeside(disc);
  const toPointer = disc.radius + gap + reachOf(size, direction);
  return { ...along(disc, direction, toPointer), ...size };
}

function pointerSizeBeside({ radius }: Disc): Size {
  const width = Math.max(narrowestPointer, 2 * radius * pointerPerDisc);
  return { width, height: width * pointerHeightPerWidth };
}

/** The largest room around the middle of the table that is clear of all else, if there is one. */
function roomInMiddle(
  { seats, moderatorPicture, controls, middle }: PlacedTable, additions: readonly Additions[],
  { middle: smallest, isCrowded }: Demand,
): Size | undefined {
  const clearances = [
    moderatorPicture, controls,
    ...seats.flatMap(({ picture, disc }) => [picture, squareAround(disc)]),
    ...(isCrowded ? [] : seats.map(({ innerSide }) => innerSide)),
    ...additions.map(({ pointer }) => pointer),
  ].map(({ x, y, width, height }) => ({
    beside: Math.abs(x - middle.x) - width / 2 - gaps.middle,
    above: Math.abs(y - middle.y) - height / 2 - gaps.middle,
  }));
  const rooms = [widestMiddle / 2, ...clearances.map(({ beside }) => beside)]
    .filter((halfWidth) => halfWidth <= Math.min(widestMiddle / 2, middle.x))
    .map((halfWidth) => {
      const limiting = clearances.filter(({ beside }) => beside < halfWidth);
      const halfHeight = Math.min(middle.y, ...limiting.map(({ above }) => above));
      return { width: 2 * halfWidth, height: 2 * halfHeight };
    })
    .filter(({ width, height }) => width >= smallest.width && height >= smallest.height);
  const [largest] = rooms.toSorted((a, b) => b.width * b.height - a.width * a.height);
  return largest && { ...largest, height: heightBesideArrow(largest.height) };
}

/**
 * What is written needs no more in a high room, so the arrow meets the Seat above or below head-on.
 */
function heightBesideArrow(height: number): number {
  const ample = Math.min(height, ampleMiddleHeight);
  return Math.max(ample, height - 2 * roomForArrow);
}

function completed(
  placed: PlacedTable, additions: readonly Additions[], room: Size, isCrowded: boolean,
): CircleLayout {
  const { seats, moderatorPicture, middle } = placed;
  const middleRoom = { ...middle, ...room };
  const votesInDeath = additions.map(({ voteInDeath }) => voteInDeath);
  const filled = { ...placed, votesInDeath, middle: middleRoom };
  const { hands, moderatorHand } = raisedHandsAt(filled);
  const handBoxes = [...hands, moderatorHand].map(squareAround);
  const moderatorPlate = { ...moderatorPicture, y: nameLineHeight / 2, height: nameLineHeight };
  const moderatorFree = freePart(moderatorPicture, moderatorPlate);
  return {
    moderatorPicture: boxOf(moderatorPicture),
    moderatorFree: boxOf(moderatorFree),
    moderatorHand: pointingTo(middle, moderatorHand),
    middle: boxOf(middleRoom),
    envelopeWidth: (seats[0]?.picture.width ?? 0) * envelopePerPicture,
    seats: seats.map((seat, index) => {
      const { inwards, picture, name, disc, innerSide } = seat;
      const { vote, voteInDeath, pointer } = additions[index];
      const free = freePart(picture, name, disc);
      const { noteLine, noteLineBesideSymbol, freeBesideNotes } = notesIn(picture, name, disc);
      return {
        picture: boxOf(picture),
        nameAt: name.y < picture.y ? "top" : "bottom",
        disc: boxAround(disc),
        innerSide: {
          ...boxOf(innerSide),
          from: inwards.y > 0.25 ? "top" : inwards.y < -0.25 ? "bottom" : "middle",
          align: inwards.x > 0.7 ? "left" : inwards.x < -0.7 ? "right" : "center",
          mayCover: isCrowded,
        },
        vote: boxAround(vote),
        voteInDeath: boxAround(voteInDeath),
        hand: pointingTo(middle, hands[index]),
        pointer: boxOf(pointer),
        ...arrowEndsAt(seat, seats, middleRoom, handBoxes),
        noteLine: noteLine && boxOf(noteLine),
        noteLineBesideSymbol: noteLineBesideSymbol && boxOf(noteLineBesideSymbol),
        free: boxOf(free),
        freeBesideNotes: boxOf(freeBesideNotes),
        envelope: { left: free.x, top: free.y },
      };
    }),
  };
}

function boxAround(disc: Disc): Box {
  const square = squareAround(disc);
  return boxOf(square);
}

/** As near to straight ahead of the Seat as nothing at another one is in the way. */
function arrowEndsAt(
  seat: PlacedSeat, seats: readonly PlacedSeat[], middle: Rectangle,
  hands: readonly Rectangle[],
): Pick<SeatPlace, "arrowStart" | "arrowTips"> {
  const atOthers = seats.filter((other) => other !== seat)
    .flatMap(({ picture, disc, innerSide }) => [picture, squareAround(disc), innerSide])
    .concat(hands);
  const ends = turnsFromInwards.map((turn) => {
    const direction = turned(seat.inwards, turn);
    return { turn, direction, end: arrowEndTowards(seat, direction) };
  });
  const start = ends.find(({ end }) => {
    const beginning = { ...end, radius: gaps.middle / 2 };
    return atOthers.every((box) => !touches(beginning, box));
  }) ?? ends[0];
  const headRadius = widthOfArrowHead / 2 + 1;
  const roomy = ends.filter(({ end, direction }) => {
    const head = { ...along(end, direction, headRadius), radius: headRadius };
    return [middle, ...atOthers].every((box) => !touches(head, box));
  });
  const oneOnEachSide = [
    roomy.find(({ turn }) => turn <= 0), roomy.find(({ turn }) => turn >= 0),
  ].filter((tip) => tip !== undefined);
  const tips = oneOnEachSide.length > 0 ? oneOnEachSide : [start];
  const pointing = ({ end: { x, y } }: { end: Position }): ArrowEnd => {
    const { innerSide } = seat;
    const angle = (Math.atan2(innerSide.y - y, innerSide.x - x) * 180) / Math.PI;
    return { left: x, top: y, angle };
  };
  return { arrowStart: pointing(start), arrowTips: tips.map(pointing) };
}

/** Halfway through the gap between the inner side and the middle of the table. */
function arrowEndTowards({ innerSide }: PlacedSeat, direction: Direction): Position {
  const { width, height } = innerSide;
  const withGap = { width: width + gaps.middle, height: height + gaps.middle };
  const halfway = reachOf(withGap, direction);
  return along(innerSide, direction, halfway);
}

/** Tried by whole pixels. */
function firstDistance(from: number, isFree: (distance: number) => boolean): number {
  let tried = from;
  while (!isFree(tried)) tried += 1;
  return tried;
}
