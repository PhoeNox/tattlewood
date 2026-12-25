// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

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

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly left: number;
  readonly top: number;
}

/** By its top left corner. */
export interface Box extends Point, Size {}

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
  /** For the sign of a raised hand, on the edge of the disc. */
  readonly hand: Box;
  /** For the sign of a vote after death, likewise. */
  readonly vote: Box;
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

/** For the name and a line of what else is told of the Player. */
export const nameHeight = 34;
const nameLineHeight = 19;
const noteLineHeight = 15;
/** For one short word in the smallest letters. */
const narrowestNotes = 44;
const lowestSymbol = 14;
const symbolWidth = 18;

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
export const envelopeHeightPerWidth = 2 / 3;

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
/** In degrees from the direction towards the middle, both ways in turn. */
const turnsFromInwards = Array.from({ length: 41 }, (_, index) =>
  (index % 2 === 0 ? 5 : -5) * Math.ceil(index / 2));

/** The superellipse with the exponent 2 is an ellipse; a larger one has straighter sides. */
const exponents = [2, 2.3, 2.6, 3];
/** The curve is measured in this many straight pieces. */
const curvePieces = 240;

const gaps = {
  pictures: 5, discs: 3, innerSides: 2, moderator: 6, controls: 4, pointer: 2, middle: 6,
};

export const gapBeforeMiddle = gaps.middle;
export const widthOfArrowHead = 10;

interface Position {
  readonly x: number;
  readonly y: number;
}

/** Of the length 1. */
type Direction = Position;

/** By its middle, unlike a Box. */
interface Rectangle extends Position, Size {}

interface Disc extends Position {
  readonly radius: number;
}

interface PlacedSeat {
  /** Towards the middle of the table, at a right angle to the ellipse. */
  readonly inwards: Direction;
  readonly picture: Rectangle;
  readonly name: Rectangle;
  readonly disc: Disc;
  readonly innerSide: Rectangle;
}

/** What stands at a disc once all Seats have their places. */
interface Additions {
  readonly hand: Disc;
  readonly vote: Disc;
  readonly pointer: Rectangle;
}

interface PlacedNotes {
  readonly noteLine?: Rectangle;
  readonly noteLineBesideSymbol?: Rectangle;
  readonly freeBesideNotes: Rectangle;
}

interface PlacedTable {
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
  const toDisc = firstDistance(
    reachOf(size, inwards) + radius - diameter * discOverPicture,
    (tried) => !touches({ ...along(stand, inwards, tried), radius }, name),
  );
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
  const [hand, vote] = freeOf(corners, seat, table);
  if (vote === undefined) return undefined;
  const pointer = pointerAt(seat, table, [hand, vote]);
  return pointer && { hand, vote, pointer };
}

/** Whatever else stands there. */
function additionsInCrowd(seat: PlacedSeat, table: PlacedTable): Additions {
  const corners = cornersOf(seat);
  const free = freeOf(corners, seat, table);
  const covered = corners.filter((corner) => !free.includes(corner));
  const [hand, vote] = [...free, ...covered];
  const pointer = pointerAt(seat, table, [hand, vote]) ?? pointerBeside(seat, seat.inwards, 0);
  return { hand, vote, pointer };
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

/** What is written needs no more in a high room, so the arrow meets the Seat above or below head-on. */
function heightBesideArrow(height: number): number {
  return Math.max(Math.min(height, ampleMiddleHeight), height - 2 * roomForArrow);
}

function completed(
  { seats, moderatorPicture, middle }: PlacedTable, additions: readonly Additions[], room: Size,
  isCrowded: boolean,
): CircleLayout {
  const moderatorPlate = { ...moderatorPicture, y: nameLineHeight / 2, height: nameLineHeight };
  const moderatorFree = freePart(moderatorPicture, moderatorPlate);
  return {
    moderatorPicture: boxOf(moderatorPicture),
    moderatorFree: boxOf(moderatorFree),
    middle: boxOf({ ...middle, ...room }),
    envelopeWidth: (seats[0]?.picture.width ?? 0) * envelopePerPicture,
    seats: seats.map((seat, index) => {
      const { inwards, picture, name, disc, innerSide } = seat;
      const { hand, vote, pointer } = additions[index];
      const free = freePart(picture, name, disc);
      const { noteLine, noteLineBesideSymbol, freeBesideNotes } = notesIn(picture, name, disc);
      return {
        picture: boxOf(picture),
        nameAt: name.y < picture.y ? "top" : "bottom",
        disc: boxOf(squareAround(disc)),
        innerSide: {
          ...boxOf(innerSide),
          from: inwards.y > 0.25 ? "top" : inwards.y < -0.25 ? "bottom" : "middle",
          align: inwards.x > 0.7 ? "left" : inwards.x < -0.7 ? "right" : "center",
          mayCover: isCrowded,
        },
        hand: boxOf(squareAround(hand)),
        vote: boxOf(squareAround(vote)),
        pointer: boxOf(pointer),
        ...arrowEndsAt(seat, seats, { ...middle, ...room }),
        noteLine: noteLine && boxOf(noteLine),
        noteLineBesideSymbol: noteLineBesideSymbol && boxOf(noteLineBesideSymbol),
        free: boxOf(free),
        freeBesideNotes: boxOf(freeBesideNotes),
        envelope: { left: free.x, top: free.y },
      };
    }),
  };
}

/** As near to straight ahead of the Seat as nothing at another one is in the way. */
function arrowEndsAt(
  seat: PlacedSeat, seats: readonly PlacedSeat[], middle: Rectangle,
): Pick<SeatPlace, "arrowStart" | "arrowTips"> {
  const atOthers = seats.filter((other) => other !== seat)
    .flatMap(({ picture, disc, innerSide }) => [picture, squareAround(disc), innerSide]);
  const ends = turnsFromInwards.map((turn) => {
    const direction = turned(seat.inwards, turn);
    return { turn, direction, end: arrowEndTowards(seat, direction) };
  });
  const start = ends.find(({ end }) =>
    atOthers.every((box) => !touches({ ...end, radius: gaps.middle / 2 }, box))) ?? ends[0];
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
  const { x, y, width, height } = innerSide;
  const withGap = { width: width + gaps.middle, height: height + gaps.middle };
  return along({ x, y }, direction, reachOf(withGap, direction));
}

/**
 * A symbol has room below the line of the notes, or else takes its beginning. Where neither leaves
 * enough to both, there is no such line beside a symbol.
 */
function notesIn(picture: Rectangle, name: Rectangle, disc: Disc): PlacedNotes {
  const free = freePart(picture, name, disc);
  const line = noteLineIn(picture, name, disc);
  const isInPicture = Math.abs(line.y - picture.y) + line.height / 2 <= picture.height / 2;
  if (!isInPicture || line.width < narrowestNotes) return { freeBesideNotes: free };
  const below = freePart(picture, joined(name, line), disc);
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
  return Math.sqrt(Math.max(radius ** 2 - away ** 2, 0));
}

/** As wide as the name, which the line lies along. */
function joined(name: Rectangle, noteLine: Rectangle): Rectangle {
  const [first, second] = name.y < noteLine.y ? [name, noteLine] : [noteLine, name];
  const [top, bottom] = [first.y - first.height / 2, second.y + second.height / 2];
  return { ...name, y: (top + bottom) / 2, height: bottom - top };
}

/**
 * The larger one of what is left above or below the disc and what is left beside it, or the one with
 * more room for a symbol where that is short.
 */
function freePart(picture: Rectangle, name: Rectangle, disc?: Disc): Rectangle {
  const isNameAtTop = name.y < picture.y;
  const [left, right] = [picture.x - picture.width / 2, picture.x + picture.width / 2];
  const top = isNameAtTop ? name.y + name.height / 2 : picture.y - picture.height / 2;
  const bottom = isNameAtTop ? picture.y + picture.height / 2 : name.y - name.height / 2;
  if (disc === undefined) return between(left, right, top, bottom);
  const parts = [
    isNameAtTop
      ? between(left, right, top, Math.min(bottom, disc.y - disc.radius))
      : between(left, right, Math.max(top, disc.y + disc.radius), bottom),
    disc.x < picture.x
      ? between(Math.max(left, disc.x + disc.radius), right, top, bottom)
      : between(left, Math.min(right, disc.x - disc.radius), top, bottom),
  ];
  const symbolIn = ({ width, height }: Rectangle) => Math.min(width, height, lowestSymbol);
  const [best] = parts.toSorted((a, b) =>
    symbolIn(b) - symbolIn(a) || b.width * b.height - a.width * a.height);
  return best;
}

/** Without a size where the edges have passed each other. */
function between(left: number, right: number, top: number, bottom: number): Rectangle {
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

/** Tried by whole pixels. */
function firstDistance(from: number, isFree: (distance: number) => boolean): number {
  let tried = from;
  while (!isFree(tried)) tried += 1;
  return tried;
}

function turned({ x, y }: Direction, degrees: number): Direction {
  const radians = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

function along(from: Position, direction: Direction, by: number): Position {
  return { x: from.x + direction.x * by, y: from.y + direction.y * by };
}

/** From the middle of something of this size to its edge. */
function reachOf({ width, height }: Size, direction: Direction): number {
  return Math.min(width / 2 / Math.abs(direction.x), height / 2 / Math.abs(direction.y));
}

function distance(a: Position, b: Position): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function overlap(a: Rectangle, b: Rectangle, gap: number): boolean {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap
    && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + gap;
}

function touches(disc: Disc, { x, y, width, height }: Rectangle, gap = 0): boolean {
  const beside = Math.max(Math.abs(disc.x - x) - width / 2, 0);
  const above = Math.max(Math.abs(disc.y - y) - height / 2, 0);
  return Math.hypot(beside, above) < disc.radius + gap;
}

function squareAround({ x, y, radius }: Disc): Rectangle {
  return { x, y, width: 2 * radius, height: 2 * radius };
}

function boxOf({ x, y, width, height }: Rectangle): Box {
  return { left: x - width / 2, top: y - height / 2, width, height };
}
