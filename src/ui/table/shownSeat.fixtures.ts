// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatClicks } from "./seatClicks";
import type { ShownSeat } from "./shownSeat";

/** A living Player of whom there is nothing to tell. */
export function plainSeat({ playerName }: Pick<ShownSeat, "playerName">): ShownSeat {
  return {
    playerName, life: "alive", canVote: true, hasVoted: false, told: [], notes: [], tags: [],
    addTagName: "Add",
  };
}

export const noClicks: SeatClicks = {
  onpicture: () => {},
  ontags: () => {},
  onremovetag: () => {},
};
