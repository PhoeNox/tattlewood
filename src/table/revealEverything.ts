// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "./game";

export type RevealEverything = { type: "revealEverything" };

export function revealEverything(game: Game): Game {
  return { ...game, everythingRevealed: true };
}
