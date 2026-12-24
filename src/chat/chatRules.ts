// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import { isNightAtTable } from "../table/phase";
import { publicSeat, type PlayerView } from "../table/playerView";
import { phaseThatCounts } from "../table/stage";
import type { ChatPartner } from "./chats";

/** All that the Chats know of the game, the same for the Moderator's page and a Player's. */
export type ChatTable = Pick<
  PlayerView, "gameNumber" | "chatSettings" | "seats" | "phase" | "winner"
>;

/** Why nobody can write in a Chat now, although it can still be read. */
export type ChatLock = "off" | "night" | "moderatorOffline";

export function chatTable(game: Game): ChatTable {
  const { gameNumber, chatSettings, winner } = game;
  const seats = game.seats.map((seat) => publicSeat(game, seat));
  return { gameNumber, chatSettings, seats, phase: phaseThatCounts(game), winner };
}

/** By all that the settings and the Phase say. */
export function lockByRules(
  table: ChatTable, from: PersonId, to: ChatPartner,
): ChatLock | undefined {
  if (to === "table") return publicLock(table);
  const isModeratorChat = from === theModerator || to === theModerator;
  // there is no Chat of two Players yet
  return isModeratorChat && table.chatSettings.moderator === "always" ? undefined : "off";
}

function publicLock(table: ChatTable): ChatLock | undefined {
  switch (table.chatSettings.public) {
    case "none": return "off";
    case "byDay": return isNightAtTable(table) ? "night" : undefined;
    case "always": return undefined;
  }
}
