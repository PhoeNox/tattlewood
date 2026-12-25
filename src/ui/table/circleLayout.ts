// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Where everything around the table stands and how large it may be. Without another unit, a number
 * is a length in percent of the table's width, which equals its height.
 *
 * The Seats stand in this order, clockwise from the top, along the four edges of the table. The
 * outermost thing at a Seat is its frame for a Camera, then comes its disc, and what the disc says
 * (name, notes, Markers) stands further in, towards the middle: below the disc along the top edge,
 * above it along the bottom edge, and beside it along the sides. The Moderator's frame has the
 * top left corner.
 */

export const circleCentre = { left: 50, top: 50 };

/** What is written in the middle of the table keeps this far from each of its edges. */
export const centreInset = 35;

/** As far from the sides as this if no Seat stands there. */
const widerCentreInset = 24;

/** Frames keep this far from the edge of the table. */
const tableMargin = 0.5;

/** Between a frame and the disc of its Seat. */
const cameraGap = 0.5;

/**
 * Between the Moderator's frame and the next one, wider than between two Players so that it stands
 * apart.
 */
const moderatorGap = 8;

/** Frames have the proportions 4:3. */
const cameraHeightPerWidth = 3 / 4;

/** Big enough for 115 x 86 px at a table 1064 px wide and 75 x 55 px at one 704 px wide. */
const cameraWidth = 10.9;
const cameraHeight = cameraWidth * cameraHeightPerWidth;

const discSize = 7.5;

/**
 * The name of a Role on the disc is at most this wide, so it may reach a little beyond the disc.
 */
const labelWidth = 10;
/** They follow the width of the table, so that "Dorfbewohner?" stays on one line down to 600 px. */
const labelFontSize = 1.5;
const labelPadding = 0.25;
const labelReach = Math.max(discSize, labelWidth) / 2;

/**
 * Along the top and bottom edge a caption is at most this wide, and at least wide enough for a
 * name.
 */
const widestRowCaption = 17;
const rowCaptionMinimum = 12.5;

/** Beside the disc a caption is this wide, and so reaches towards the middle of the table. */
const sideCaptionWidth = 12.3;

/** A caption of realistic height: a name, a note and a Marker or two. Longer ones are possible. */
export const realisticCaptionHeight = 10;

/** Between a disc and its caption. */
const captionGap = 0.3;

/** Seats along an edge keep at least this far apart, measured between their middles. */
const rowSpacing = { least: 14.3, most: 16 };
const columnSpacing = { least: 11, most: 14 };

/**
 * The Pointer stands between two discs. Along the sides there is less room between them, so it is
 * tilted towards the captions, by this many degrees from the horizontal.
 */
export const pointerThickness = 2.6;
const longestPointer = 5;
const pointerGap = 0.4;
const sidePointerAngle = 65;

/** An Envelope that flies from one Seat to another, in proportion to the table. */
export const envelopeSize = { width: 3.4, height: (3.4 * 2) / 3 };
/** Between a disc and the Envelope that rests at it. */
const envelopeGap = 0.1;

/** The place of a frame, from the top left corner of the table. Its height is 3/4 of its width. */
export interface CameraPlace {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  /** Away from the disc, whose raised hand and vote sign take the corners next to it. */
  readonly symbolCorner: SymbolCorner;
}

export type SymbolCorner = "top left" | "bottom left" | "bottom right";

/** From the centre of a disc. */
export interface Offset {
  readonly x: number;
  readonly y: number;
}

/** Where the name, notes and Markers of a Seat stand, towards the middle of the table. */
export interface CaptionPlace {
  readonly side: "above" | "below" | "left" | "right";
  /** From the edge of the disc, enough to clear the name of a Role that is wider than the disc. */
  readonly gap: number;
  /** The widest a line may be. */
  readonly width: number;
}

/** What the circle leaves to the content of one Seat. */
export interface SeatSpace {
  readonly discSize: number;
  /** The name of a Role on the disc may be this wide, and reach beyond a small disc. */
  readonly labelWidth: number;
  readonly labelFontSize: number;
  /** On the left and on the right. */
  readonly labelPadding: number;
  readonly largestHand: number;
  readonly largestVote: number;
  /** Away from the middle line of the table, to tell which of two corners takes the raised hand. */
  readonly outwardSide: "left" | "right";
  /** The corner of the frame nearest to the disc takes the raised hand. */
  readonly handAt: Offset;
  /** The neighbouring corner along the same edge takes the vote sign of a dead Player. */
  readonly voteAt: Offset;
  readonly caption: CaptionPlace;
}

/** Where the Pointer stands when it points at a Seat. */
export interface PointerPlace {
  /** The middle of the Pointer. */
  readonly left: number;
  readonly top: number;
  /** In degrees clockwise from pointing to the right. */
  readonly angle: number;
  readonly length: number;
}

export interface SeatPlace {
  /** The centre of the disc. */
  readonly left: number;
  readonly top: number;
  readonly camera: CameraPlace;
  readonly pointer: PointerPlace;
  /**
   * The middle of an Envelope as it sets out or arrives, just outside the disc on the side away
   * from the caption.
   */
  readonly envelope: { readonly left: number; readonly top: number };
  readonly space: SeatSpace;
}

/**
 * The Moderator's frame, in the top left corner of the table so that it is told apart from the
 * Players'.
 */
export const moderatorCamera: CameraPlace = {
  left: tableMargin, top: tableMargin, width: cameraWidth, symbolCorner: "bottom left",
};

/** How far what is written in the middle keeps from the left and right edge of the table. */
export function centreSideInset(seatCount: number): number {
  const { left, right } = seatsPerEdge(seatCount);
  return left + right === 0 ? widerCentreInset : centreInset;
}

/** Seats are counted from 0, clockwise from the top. */
export function seatPlace(index: number, seatCount: number): SeatPlace {
  const place = layoutOf(seatCount)[index];
  if (place === undefined) throw new RangeError(`No Seat ${index} among ${seatCount}`);
  return place;
}

const layouts = new Map<number, readonly SeatPlace[]>();

function layoutOf(seatCount: number): readonly SeatPlace[] {
  const known = layouts.get(seatCount);
  if (known !== undefined) return known;
  const places = slotsClockwise(seatCount).map(placeAt);
  layouts.set(seatCount, places);
  return places;
}

type Edge = "top" | "right" | "bottom" | "left";

interface Slot {
  readonly edge: Edge;
  /** The middle of the frame. */
  readonly x: number;
  readonly y: number;
  /** To the next Seat along the edge. */
  readonly spacing: number;
}

const rowCaptionRoom = rowCaptionMinimum / 2 + tableMargin;
const frameLeftMiddle = tableMargin + cameraWidth / 2;
const frameRightMiddle = 100 - frameLeftMiddle;
const frameTopMiddle = tableMargin + cameraHeight / 2;
const frameBottomMiddle = 100 - frameTopMiddle;
const afterModerator = tableMargin + cameraWidth + moderatorGap + cameraWidth / 2;

/** Below the captions along the top edge, and above those along the bottom edge. */
const columnTop = tableMargin + cameraHeight + cameraGap + discSize + captionGap
  + realisticCaptionHeight + 0.5 + realisticCaptionHeight / 2;

const ranges = {
  top: { from: afterModerator, to: 100 - rowCaptionRoom },
  bottom: { from: rowCaptionRoom, to: 100 - rowCaptionRoom },
  right: { from: columnTop, to: 100 - columnTop },
  left: { from: columnTop, to: 100 - columnTop },
};

const spacings = { top: rowSpacing, bottom: rowSpacing, right: columnSpacing, left: columnSpacing };

function capacity(edge: Edge): number {
  const { from, to } = ranges[edge];
  return 1 + Math.floor((to - from) / spacings[edge].least);
}

const symbolCorners: Record<Edge, SymbolCorner> = {
  top: "top left", right: "bottom right", bottom: "bottom left", left: "bottom left",
};

const edges: readonly Edge[] = ["top", "right", "bottom", "left"];

/** Few Seats go to the top and the bottom, many fill every edge in proportion to what it holds. */
function seatsPerEdge(seatCount: number): Record<Edge, number> {
  if (seatCount <= 3) {
    return { top: 1, right: 0, bottom: seatCount - 1, left: 0 };
  }
  const total = edges.reduce((sum, edge) => sum + capacity(edge), 0);
  const shares = edges.map((edge) => ({ edge, share: (seatCount * capacity(edge)) / total }));
  const floors = shares.map(({ edge, share }) => [edge, Math.floor(share)] as const);
  const counts = Object.fromEntries(floors) as Record<Edge, number>;
  const missing = seatCount - Object.values(counts).reduce((sum, count) => sum + count, 0);
  const byRemainder = shares.toSorted((a, b) => (b.share % 1) - (a.share % 1));
  byRemainder.slice(0, missing).forEach(({ edge }) => counts[edge]++);
  return counts;
}

/**
 * Evenly spaced, as far apart as the range allows, and in the middle of the table if the range
 * allows that.
 */
function along(edge: Edge, count: number): { positions: number[]; spacing: number } {
  const { from, to } = ranges[edge];
  const { most } = spacings[edge];
  const spacing = count > 1 ? Math.min(most, (to - from) / (count - 1)) : most;
  const first = Math.max(from, circleCentre.left - (spacing * (count - 1)) / 2);
  const positions = Array.from({ length: count }, (_, index) => first + index * spacing);
  return { positions, spacing };
}

function slotsClockwise(seatCount: number): Slot[] {
  const counts = seatsPerEdge(seatCount);
  const top = along("top", counts.top);
  const right = along("right", counts.right);
  const bottom = along("bottom", counts.bottom);
  const left = along("left", counts.left);
  const topSlots = top.positions
    .map((x) => ({ edge: "top" as const, x, y: frameTopMiddle, spacing: top.spacing }));
  const rightSlots = right.positions
    .map((y) => ({ edge: "right" as const, x: frameRightMiddle, y, spacing: right.spacing }));
  const bottomSlots = bottom.positions.toReversed()
    .map((x) => ({ edge: "bottom" as const, x, y: frameBottomMiddle, spacing: bottom.spacing }));
  const leftSlots = left.positions.toReversed()
    .map((y) => ({ edge: "left" as const, x: frameLeftMiddle, y, spacing: left.spacing }));
  const clockwise = [...topSlots, ...rightSlots, ...bottomSlots, ...leftSlots];
  const firstRightOfMiddle = Math.max(topSlots.findIndex(({ x }) => x >= circleCentre.left), 0);
  return [...clockwise.slice(firstRightOfMiddle), ...clockwise.slice(0, firstRightOfMiddle)];
}

function placeAt({ edge, x, y, spacing }: Slot): SeatPlace {
  const camera = {
    left: x - cameraWidth / 2,
    top: y - cameraHeight / 2,
    width: cameraWidth,
    symbolCorner: symbolCorners[edge],
  };
  const discFromFrameX = cameraWidth / 2 + cameraGap + labelReach;
  const discFromFrameY = cameraHeight / 2 + cameraGap + discSize / 2;
  const left = edge === "top" || edge === "bottom"
    ? x
    : edge === "right" ? x - discFromFrameX : x + discFromFrameX;
  const top = edge === "left" || edge === "right"
    ? y
    : edge === "top" ? y + discFromFrameY : y - discFromFrameY;
  const outwardSide = left >= circleCentre.left ? "right" : "left";
  const fromDisc = discSize / 2 + envelopeGap + envelopeSize.height / 2;
  return {
    left,
    top,
    camera,
    pointer: pointerAt(edge, { left, top }, spacing),
    envelope: { left, top: edge === "bottom" ? top + fromDisc : top - fromDisc },
    space: {
      discSize,
      labelWidth,
      labelFontSize,
      labelPadding,
      largestHand: 0.43 * discSize,
      largestVote: 0.33 * discSize,
      outwardSide,
      ...cornersNextToDisc(camera, { left, top }, outwardSide),
      caption: captionOf(edge, x, spacing),
    },
  };
}

function captionOf(edge: Edge, x: number, spacing: number): CaptionPlace {
  const sides = { top: "below", bottom: "above", right: "left", left: "right" } as const;
  const side = sides[edge];
  if (edge === "right" || edge === "left") {
    return { side, gap: labelReach - discSize / 2 + captionGap, width: sideCaptionWidth };
  }
  const toTableEdge = 2 * (50 - Math.abs(x - circleCentre.left) - tableMargin);
  return { side, gap: captionGap, width: Math.min(widestRowCaption, spacing - 1, toTableEdge) };
}

function cornersNextToDisc(
  camera: CameraPlace, disc: { left: number; top: number }, outwardSide: "left" | "right",
): Pick<SeatSpace, "handAt" | "voteAt"> {
  const height = camera.width * cameraHeightPerWidth;
  const centre = {
    x: camera.left + camera.width / 2 - disc.left,
    y: camera.top + height / 2 - disc.top,
  };
  const outward = outwardSide === "right" ? 1 : -1;
  const sideOfEdge = (from: number) => (Math.abs(from) < 1e-9 ? outward : Math.sign(from));
  const towardDisc = { x: -sideOfEdge(centre.x), y: -sideOfEdge(centre.y) };
  const nearest = {
    x: centre.x + (towardDisc.x * camera.width) / 2,
    y: centre.y + (towardDisc.y * height) / 2,
  };
  const nearestEdgeIsHorizontal = Math.abs(centre.y) / height >= Math.abs(centre.x) / camera.width;
  const neighbour = nearestEdgeIsHorizontal
    ? { x: nearest.x - towardDisc.x * camera.width, y: nearest.y }
    : { x: nearest.x, y: nearest.y - towardDisc.y * height };
  return { handAt: nearest, voteAt: neighbour };
}

/**
 * Right beside the disc and pointing at its centre, on the side towards the middle of the edge,
 * where there is always room and never the raised hand.
 */
function pointerAt(edge: Edge, disc: { left: number; top: number }, spacing: number): PointerPlace {
  if (edge === "top" || edge === "bottom") {
    const length = Math.min(longestPointer, spacing - 2 * labelReach - 2 * pointerGap);
    const angle = disc.left >= circleCentre.left ? 0 : 180;
    return pointerTowards(disc, angle, labelReach + pointerGap, length);
  }
  const downwards = disc.top >= circleCentre.top ? sidePointerAngle : -sidePointerAngle;
  const angle = edge === "right" ? downwards : 180 - downwards;
  return pointerTowards(disc, angle, discSize / 2 + pointerGap, longestPointer);
}

function pointerTowards(
  disc: { left: number; top: number }, angle: number, tipFromDisc: number, length: number,
): PointerPlace {
  const radians = (angle * Math.PI) / 180;
  const fromDisc = tipFromDisc + length / 2;
  return {
    left: disc.left - Math.cos(radians) * fromDisc,
    top: disc.top - Math.sin(radians) * fromDisc,
    angle,
    length,
  };
}
