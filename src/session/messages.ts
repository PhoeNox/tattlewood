// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatMessage, MessageId } from "../chat/chats";
import { chatText } from "../chat/chatText";
import { isRecord, parseJson } from "../json";
import type { PresenceClaim, PresenceId, Roster } from "../media/presence";
import { printable } from "../printable";
import { theModerator } from "../table/person";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import type { TalkAction } from "../talk/talkAction";
import type { TalksView } from "../talk/talksView";
import type { SeatProof } from "./gameStorage";

/** Counts the actions of one page of a Player; 0 stands for none yet. */
export type ActionNumber = number;

/** With a Seat proof the Player returns to that Seat, and the name does not matter. */
export type PlayerMessage =
  | { type: "hello"; playerName: string; seatProof?: SeatProof; presence: PresenceClaim }
  | { type: "act"; number: ActionNumber; action: PlayerAction }
  /** Asks for the Moderator's time; the own one comes back with the answer. */
  | { type: "askTime"; askedAt: number }
  /** For another Presence, to connect with it directly. */
  | { type: "signal"; to: PresenceId; signal: string }
  | { type: "talk"; action: TalkAction }
  | ChatPlayerMessage;

/** Leaves out what the Moderator's browser knows itself: the sender, their name and the Phase. */
export interface ChatPlayerMessage {
  readonly type: "chat";
  readonly id: MessageId;
  readonly to: "table" | "moderator";
  readonly text: string;
}

/** Whether what a Player writes there goes through the Moderator's browser. */
export function goesToModerator(to: unknown): to is ChatPlayerMessage["to"] {
  return to === "table" || to === theModerator;
}

/** The view without the Role Set, whose long texts seldom change. */
type ChangingView = Omit<PlayerView, "roleSet">;

/** Each time by the steady clock of the one who wrote it. */
export interface TimeAnswer {
  readonly askedAt: number;
  readonly moderatorTime: number;
}

export type ModeratorMessage =
  | { type: "seatProof"; proof: SeatProof }
  /** Contains the actions received on this link up to the given one, also those refused. */
  | { type: "view"; view: ChangingView; lastAction: ActionNumber; moderatorTime: number }
  /** Goes ahead of the view that needs it; it names none while no game is chosen. */
  | { type: "roleSet"; roleSet?: PlayerView["roleSet"] }
  | ({ type: "time" } & TimeAnswer)
  | { type: "roster"; roster: Roster }
  | { type: "signal"; from: PresenceId; signal: string }
  /** Kept apart from the view, which goes to everyone and so would tell of a talk by night. */
  | { type: "talks"; view: TalksView }
  | ChatModeratorMessage
  | { type: "seatDeleted" }
  | { type: "roomClosed" };

/** Kept apart from the view as well, which goes out again with each change. */
export type ChatModeratorMessage =
  /** All that is kept for this page, once on each link after the first view. */
  | { readonly type: "chats"; readonly messages: readonly ChatMessage[] }
  /** Each later one, to its sender as well. */
  | { readonly type: "chat"; readonly message: ChatMessage };

export function writeMessage(message: PlayerMessage | ModeratorMessage): string {
  return JSON.stringify(message);
}

/** In UTF-16 units, as the length limit of an input field counts. */
export const LONGEST_PLAYER_NAME = 40;
/** Many times what a browser writes to describe a connection with sound and picture. */
export const LONGEST_SIGNAL = 50_000;
/** More than a random id needs; everyone at the table receives it. */
const LONGEST_PRESENCE_ID = 100;
/** As crypto.randomUUID() writes it. */
const randomId = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

export function readPlayerMessage(text: string): PlayerMessage | undefined {
  const message = parseJson(text);
  if (!isRecord(message)) {
    return undefined;
  }
  switch (message.type) {
    case "hello": return readHello(message);
    case "act": return readAct(message);
    case "askTime": return readAskTime(message);
    case "signal": return readSignal(message);
    case "talk": return readTalk(message);
    case "chat": return readChat(message);
    default: return undefined;
  }
}

function readHello(message: Record<string, unknown>): PlayerMessage | undefined {
  const presence = readPresenceClaim(message.presence);
  if (
    typeof message.playerName !== "string"
    || !["string", "undefined"].includes(typeof message.seatProof)
    || presence === undefined
  ) {
    return undefined;
  }
  const playerName = shortened(printable(message.playerName).trim());
  const seatProof = message.seatProof as SeatProof | undefined;
  return playerName === "" ? undefined : { type: "hello", playerName, seatProof, presence };
}

/** Refusing a longer name would keep a Player who joined with one from returning to the Seat. */
function shortened(playerName: string): string {
  const halfCharacterAtEnd = /[\uD800-\uDBFF]$/;
  return playerName.slice(0, LONGEST_PLAYER_NAME).replace(halfCharacterAtEnd, "");
}

function readPresenceClaim(claim: unknown): PresenceClaim | undefined {
  if (
    !isRecord(claim)
    || typeof claim.id !== "string"
    || claim.id.length > LONGEST_PRESENCE_ID
    || typeof claim.openedAt !== "number"
  ) {
    return undefined;
  }
  return { id: claim.id, openedAt: claim.openedAt };
}

function readAct({ number, action }: Record<string, unknown>): PlayerMessage | undefined {
  if (
    typeof number !== "number"
    || !isRecord(action)
    || action.type !== "raiseHand"
    || typeof action.raised !== "boolean"
    || typeof action.attempt !== "number"
  ) {
    return undefined;
  }
  const { raised, attempt } = action;
  return { type: "act", number, action: { type: "raiseHand", raised, attempt } };
}

function readAskTime({ askedAt }: Record<string, unknown>): PlayerMessage | undefined {
  return typeof askedAt === "number" ? { type: "askTime", askedAt } : undefined;
}

function readSignal({ to, signal }: Record<string, unknown>): PlayerMessage | undefined {
  if (typeof to !== "string" || typeof signal !== "string" || signal.length > LONGEST_SIGNAL) {
    return undefined;
  }
  return { type: "signal", to, signal };
}

function readTalk({ action }: Record<string, unknown>): PlayerMessage | undefined {
  const talkAction = isRecord(action) ? readTalkAction(action) : undefined;
  return talkAction && { type: "talk", action: talkAction };
}

function readTalkAction(action: Record<string, unknown>): TalkAction | undefined {
  const { type, to, from, accepted, talk } = action;
  if ((type === "ask" || type === "withdraw") && typeof to === "string") return { type, to };
  if (type === "answer" && typeof from === "string" && typeof accepted === "boolean") {
    return { type, from, accepted };
  }
  if (type === "join" && typeof talk === "string") return { type, talk };
  if (type === "reportSeparation" && typeof talk === "string" && typeof from === "string") {
    return { type, talk, from };
  }
  return type === "leave" ? { type } : undefined;
}

function readChat({ id, to, text: typed }: Record<string, unknown>): PlayerMessage | undefined {
  if (
    typeof id !== "string"
    || !randomId.test(id)
    || !goesToModerator(to)
    || typeof typed !== "string"
  ) {
    return undefined;
  }
  const text = chatText(typed);
  return text === undefined ? undefined : { type: "chat", id, to, text };
}

/** Checks only the frame, because the Player accepts a link only from the Moderator's key. */
export function readModeratorMessage(text: string): ModeratorMessage | undefined {
  const message = parseJson(text);
  return isRecord(message) ? (message as ModeratorMessage) : undefined;
}
