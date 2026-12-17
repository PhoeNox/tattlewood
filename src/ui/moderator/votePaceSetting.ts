// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { browserStorage } from "../../browserStorage";

const storageKey = "tattlewood.votePace";

/** Milliseconds from one Seat to the next in a vote in turn. */
export const defaultVotePace = 3000;

export function rememberedVotePace(): number {
  const remembered = Number(browserStorage.read(storageKey));
  return Number.isFinite(remembered) && remembered > 0 ? remembered : defaultVotePace;
}

export function rememberVotePace(pace: number) {
  browserStorage.write(storageKey, String(pace));
}
