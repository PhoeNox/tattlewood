// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** How large a picture is captured, and how much of a connection each receiver may take of it. */
export interface PictureSize {
  readonly width: number;
  readonly height: number;
  /** In bits per second, to each receiver. */
  readonly maxBitrate: number;
}

export const PICTURE_FRAME_RATE = 15;

/** Up to this many Seats the pictures are larger. */
export const MOST_SEATS_AT_FULL_SIZE = 10;

/** No larger than the table shows it, so that 20 Seats stay usable on a slow connection. */
export function pictureSizeFor(seatCount: number): PictureSize {
  return seatCount <= MOST_SEATS_AT_FULL_SIZE
    ? { width: 240, height: 180, maxBitrate: 130_000 }
    : { width: 160, height: 120, maxBitrate: 60_000 };
}

export function isSamePictureSize(size: PictureSize, other: PictureSize): boolean {
  return size.width === other.width
    && size.height === other.height
    && size.maxBitrate === other.maxBitrate;
}
