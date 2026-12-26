// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatPlace } from "./circleLayout";
import type { FrameMedia } from "./frameMedia";

/** Where a Seat stands beside its picture: its notes make room for a symbol in that. */
export function placeBeside(
  { away, disconnected }: Pick<FrameMedia, "away" | "disconnected">, place: SeatPlace,
): SeatPlace {
  return away || disconnected ? { ...place, noteLine: place.noteLineBesideSymbol } : place;
}
