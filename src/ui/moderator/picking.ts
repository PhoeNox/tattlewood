// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatId } from "../../table/game";

/** The Seats clicked so far while the Moderator enters a nomination. */
export type Picking = { nominator?: SeatId };
