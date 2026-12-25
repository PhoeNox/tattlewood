// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";

/** One after the other. */
export function applying(start: Game, actions: readonly ModeratorAction[]): Game {
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random), start,
  );
}
