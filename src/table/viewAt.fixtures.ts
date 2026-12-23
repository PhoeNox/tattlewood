// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import { viewFor } from "./playerView";
import { viewAt, type SeenView } from "./viewAt";

/** What the page of the Player on that Seat shows when it gets its view at that time. */
export function seenFrom(game: Game, seat: SeatId, now: number): SeenView {
  const view = viewFor(game, seat, now);
  return viewAt(view, now);
}
