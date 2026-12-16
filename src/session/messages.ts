// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord, parseJson } from "../json";

export type PlayerMessage = { type: "hello"; playerName: string };

export function writeMessage(message: PlayerMessage): string {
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
