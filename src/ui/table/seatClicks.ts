// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatId } from "../../table/game";

/** What a page does at a click on a part of a Seat. */
export interface SeatClicks {
  readonly onpicture: (seat: SeatId) => void;
  /** Without it, the discs are no buttons. */
  readonly ondisc?: (seat: SeatId) => void;
  /** On the plus, and on what stands for the tags without room. */
  readonly ontags: (seat: SeatId) => void;
  readonly onremovetag: (seat: SeatId, tag: number) => void;
}
