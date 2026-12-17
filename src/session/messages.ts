// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord, parseJson } from "../json";
import type { PlayerView } from "../table/playerView";

export type PlayerMessage = { type: "hello"; playerName: string };

export type ModeratorMessage = { type: "view"; view: PlayerView } | { type: "seatDeleted" };

export function writeMessage(message: PlayerMessage | ModeratorMessage): string {
  return JSON.stringify(message);
}

export function readPlayerMessage(text: string): PlayerMessage | undefined {
  const message = parseJson(text);
  if (!isRecord(message) || message.type !== "hello" || typeof message.playerName !== "string") {
    return undefined;
  }
  const playerName = message.playerName.trim();
  return playerName === "" ? undefined : { type: "hello", playerName };
}

/** Checks only the frame, because the Player accepts a link only from the Moderator's key. */
export function readModeratorMessage(text: string): ModeratorMessage | undefined {
  const message = parseJson(text);
  return isRecord(message) ? (message as ModeratorMessage) : undefined;
}
