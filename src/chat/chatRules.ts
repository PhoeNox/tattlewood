// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import { publicSeat, type PlayerView } from "../table/playerView";
import { isNightAtTable, phaseThatCounts } from "../table/stage";
import type { ChatPartner } from "./chats";

/** All that the Chats know of the game, the same for the Moderator's page and a Player's. */
export type ChatTable = Pick<
  PlayerView,
  "gameNumber" | "seatingNumber" | "chatSettings" | "seats" | "phase" | "rolesShown" | "winner"
>;

/** Why nobody can write in a Chat now, although it can still be read. */
export type ChatLock =
  | "off" | "night" | "notNeighbours"
  | "moderatorOffline"
  /** Another page of the own Seat takes part, and only that one has direct connections. */
  | "otherPage"
  | "playerOffline" | "noDirectConnection";

export function chatTable(game: Game): ChatTable {
  const { gameNumber, seatingNumber, chatSettings, rolesShown, winner } = game;
  const seats = game.seats.map((seat) => publicSeat(game, seat));
  const phase = phaseThatCounts(game);
  return { gameNumber, seatingNumber, chatSettings, seats, phase, rolesShown, winner };
}

/** By all that the settings and the Phase say. */
export function lockByRules(
  table: ChatTable, from: PersonId, to: ChatPartner,
): ChatLock | undefined {
  if (to === "table") return publicLock(table);
  const isModeratorChat = from === theModerator || to === theModerator;
  if (!isModeratorChat) return playersLock(table, from, to);
  return table.chatSettings.moderator === "always" ? undefined : "off";
}

function publicLock(table: ChatTable): ChatLock | undefined {
  switch (table.chatSettings.public) {
    case "none": return "off";
    case "byDay": return isNightAtTable(table) ? "night" : undefined;
    case "always": return undefined;
  }
}

/** The reason that lasts longest comes first. */
function playersLock(table: ChatTable, from: SeatId, to: SeatId): ChatLock | undefined {
  const { between, open } = table.chatSettings.players;
  const areSeated = [from, to].every((seat) => table.seats.some(({ id }) => id === seat));
  if (between === "nobody" || !areSeated) return "off";
  if (between === "neighbours" && !areNeighbours(table, from, to)) return "notNeighbours";
  return open === "byDay" && isNightAtTable(table) ? "night" : undefined;
}

/** The last Seat stands beside the first one. */
function areNeighbours({ seats }: ChatTable, seat: SeatId, other: SeatId): boolean {
  const order = seats.map(({ id }) => id);
  const distance = Math.abs(order.indexOf(seat) - order.indexOf(other));
  return distance === 1 || distance === seats.length - 1;
}
