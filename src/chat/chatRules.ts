// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "../table/game";
import { isNightAtTable } from "../table/phase";
import type { PlayerView } from "../table/playerView";
import { phaseThatCounts } from "../table/stage";

/** All that the Chats know of the game, the same for the Moderator's page and a Player's. */
export type ChatTable = Pick<PlayerView, "gameNumber" | "chatSettings" | "phase" | "winner">;

/** Why nobody can write in a Chat now, although it can still be read. */
export type ChatLock = "off" | "night" | "moderatorOffline";

export function chatTable(game: Game): ChatTable {
  const { gameNumber, chatSettings, winner } = game;
  return { gameNumber, chatSettings, phase: phaseThatCounts(game), winner };
}

/** For the Public Chat, by all that the settings and the Phase say. */
export function lockByRules(table: ChatTable): ChatLock | undefined {
  switch (table.chatSettings.public) {
    case "none": return "off";
    case "byDay": return isNightAtTable(table) ? "night" : undefined;
    case "always": return undefined;
  }
}
