// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord, parseJson } from "../json";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import type { SeatProof } from "./gameStorage";

/** With a Seat proof the Player returns to that Seat, and the name does not matter. */
export type PlayerMessage =
  | { type: "hello"; playerName: string; seatProof?: SeatProof }
  | { type: "act"; action: PlayerAction };

export type ModeratorMessage =
  | { type: "seatProof"; proof: SeatProof }
  | { type: "view"; view: PlayerView }
  | { type: "seatDeleted" }
  | { type: "roomClosed" };

export function writeMessage(message: PlayerMessage | ModeratorMessage): string {
  return JSON.stringify(message);
}

export function readPlayerMessage(text: string): PlayerMessage | undefined {
  const message = parseJson(text);
  if (isRecord(message) && message.type === "act") {
    return readAction(message.action);
  }
  if (
    !isRecord(message)
    || message.type !== "hello"
    || typeof message.playerName !== "string"
    || !["string", "undefined"].includes(typeof message.seatProof)
  ) {
    return undefined;
  }
  const playerName = message.playerName.trim();
  const seatProof = message.seatProof as SeatProof | undefined;
  return playerName === "" ? undefined : { type: "hello", playerName, seatProof };
}

function readAction(action: unknown): PlayerMessage | undefined {
  if (!isRecord(action) || action.type !== "raiseHand" || typeof action.raised !== "boolean") {
    return undefined;
  }
  return { type: "act", action: { type: "raiseHand", raised: action.raised } };
}

/** Checks only the frame, because the Player accepts a link only from the Moderator's key. */
export function readModeratorMessage(text: string): ModeratorMessage | undefined {
  const message = parseJson(text);
  return isRecord(message) ? (message as ModeratorMessage) : undefined;
}
