// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { browserStorage } from "../../browserStorage";

const storageKey = "tattlewood.votePace";

/** Milliseconds from one Seat to the next in a vote in turn. */
const defaultVotePace = 800;
export const shortestVotePace = 300;
export const longestVotePace = 5000;

export function rememberedVotePace(): number {
  const remembered = Number(browserStorage.read(storageKey));
  const isPossible = remembered >= shortestVotePace && remembered <= longestVotePace;
  return isPossible ? remembered : defaultVotePace;
}

export function rememberVotePace(pace: number) {
  browserStorage.write(storageKey, String(pace));
}
