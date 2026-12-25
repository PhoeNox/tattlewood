// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** How large a picture is captured, and how much of a connection each receiver may take of it. */
export interface PictureSize {
  readonly width: number;
  readonly height: number;
  /** Per second. */
  readonly frameRate: number;
  /** In bits per second, to each receiver. */
  readonly maxBitrate: number;
}

/** Up to this many Seats the pictures at the table are larger. */
const MOST_SEATS_AT_FULL_SIZE = 10;

/** Up to this many people in a Private Talk its pictures are the largest of all. */
const MOST_PEOPLE_AT_BEST_SIZE = 4;

/** With more people than this in a Private Talk its pictures are those of the table. */
const MOST_PEOPLE_AT_TALK_SIZE = 10;

/**
 * The fewer people are in a Private Talk, the more of the connection each of them may take.
 * Without a number of people this is the size at the table.
 */
export function pictureSizeFor(seatCount: number, peopleInTalk?: number): PictureSize {
  if (peopleInTalk === undefined || peopleInTalk > MOST_PEOPLE_AT_TALK_SIZE) {
    return tableSizeFor(seatCount);
  }
  return peopleInTalk <= MOST_PEOPLE_AT_BEST_SIZE
    ? { width: 640, height: 480, frameRate: 24, maxBitrate: 800_000 }
    : { width: 320, height: 240, frameRate: 15, maxBitrate: 250_000 };
}

/**
 * For many Seats it is smaller, even where the table shows it larger, so that 20 Seats stay
 * usable on a slow connection.
 */
function tableSizeFor(seatCount: number): PictureSize {
  return seatCount <= MOST_SEATS_AT_FULL_SIZE
    ? { width: 240, height: 180, frameRate: 15, maxBitrate: 130_000 }
    : { width: 160, height: 120, frameRate: 15, maxBitrate: 60_000 };
}

export function isSamePictureSize(size: PictureSize, other: PictureSize): boolean {
  return size.width === other.width
    && size.height === other.height
    && size.frameRate === other.frameRate
    && size.maxBitrate === other.maxBitrate;
}
