// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  goesToModerator, isMessageId, type ChatMessage, type Envelope, type MessageId,
} from "../chat/chats";
import { chatText } from "../chat/chatText";
import { isRecord, parseJson } from "../json";
import type { PresenceClaim, PresenceId, Roster } from "../media/presence";
import { printable } from "../printable";
import type { SeatId } from "../table/game";
import type { HandRecord } from "../table/hand";
import type { Phase } from "../table/phase";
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

export type ChatPlayerMessage =
  /** Leaves out what the Moderator's browser knows itself: the sender, their name and the Phase. */
  | {
    readonly type: "chat";
    readonly id: MessageId;
    readonly to: "table" | "moderator";
    readonly text: string;
  }
  /**
   * What the sender has written to other Players while the Moderator was to read it. The page may
   * not have heard yet of a new game.
   */
  | {
    readonly type: "chatCopies";
    readonly gameNumber: number;
    readonly messages: readonly ChatCopy[];
  }
  /**
   * That a message to another Player has arrived, so that everyone is shown an Envelope; nothing of
   * the message goes along. The game and the Occupant it was for stand for the same as in a copy.
   */
  | {
    readonly type: "chatNotice";
    readonly gameNumber: number;
    readonly to: SeatId;
    readonly handOvers: number;
  };

/** One message between two Players; the link tells who sent it. */
interface ChatCopy {
  readonly id: MessageId;
  readonly to: SeatId;
  /** Name the Occupant it was written to, because the copy counts for that person only. */
  readonly handOvers: number;
  readonly text: string;
  /**
   * How many milliseconds ago the confirmation came, so that the clocks of the two computers need
   * not agree.
   */
  readonly age: number;
  /** The one in which it arrived, which may be long over. */
  readonly phase?: Phase;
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
  /** Goes ahead of the view without the Timer that it stops; none is kept. */
  | { type: "recall"; moderatorTime: number }
  | ChatModeratorMessage
  | { type: "seatDeleted" }
  | { type: "roomClosed" };

/** Kept apart from the view as well, which goes out again with each change. */
export type ChatModeratorMessage =
  /** All that is kept for this page, once on each link after the first view. */
  | { readonly type: "chats"; readonly messages: readonly ChatMessage[] }
  /** Each later one, to its sender as well. */
  | { readonly type: "chat"; readonly message: ChatMessage }
  /** The Moderator's browser is done with these copies and wants none of them again. */
  | { readonly type: "chatCopiesTaken"; readonly ids: readonly MessageId[] }
  /** To every page, as soon as two Players have written to each other; none is kept. */
  | { readonly type: "envelope"; readonly envelope: Envelope };

const chatModeratorMessageTypes = {
  chats: true,
  chat: true,
  chatCopiesTaken: true,
  envelope: true,
} satisfies Record<ChatModeratorMessage["type"], true>;

export function isChatModeratorMessage(
  message: ModeratorMessage,
): message is ChatModeratorMessage {
  return Object.hasOwn(chatModeratorMessageTypes, message.type);
}

export function writeMessage(message: PlayerMessage | ModeratorMessage): string {
  return JSON.stringify(message);
}

/** In UTF-16 units, as the length limit of an input field counts. */
export const LONGEST_PLAYER_NAME = 40;
/** Many times what a browser writes to describe a connection with sound and picture. */
export const LONGEST_SIGNAL = 50_000;
/** More than a random id needs; everyone at the table receives it. */
const LONGEST_PRESENCE_ID = 100;

export function readPlayerMessage(text: string): PlayerMessage | undefined {
  const message = parseJson(text);
  if (!isRecord(message)) {
    return undefined;
  }
  const kind = message.type as PlayerMessage["type"];
  switch (kind) {
    case "hello": return readHello(message);
    case "act": return readAct(message);
    case "askTime": return readAskTime(message);
    case "signal": return readSignal(message);
    case "talk": return readTalk(message);
    case "chat": return readChat(message);
    case "chatCopies": return readChatCopies(message);
    case "chatNotice": return readChatNotice(message);
    default:
      // anything may arrive here; `never` only means that no kind is left without a case
      kind satisfies never;
      return undefined;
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
  const playerAction = isRecord(action) ? readPlayerAction(action) : undefined;
  if (typeof number !== "number" || playerAction === undefined) return undefined;
  return { type: "act", number, action: playerAction };
}

/** Two kinds, so that a click meant to ask to speak never counts in a Vote begun meanwhile. */
function readPlayerAction(action: Record<string, unknown>): PlayerAction | undefined {
  const { type, raised, attempt } = action;
  if (typeof raised !== "boolean") return undefined;
  if (type === "moveHand") return { type, raised };
  return type === "raiseHand" && typeof attempt === "number"
    ? { type, raised, attempt } : undefined;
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
  if (!isMessageId(id) || !goesToModerator(to) || typeof typed !== "string") {
    return undefined;
  }
  const text = chatText(typed);
  return text === undefined ? undefined : { type: "chat", id, to, text };
}

function readChatCopies(
  { gameNumber, messages }: Record<string, unknown>,
): PlayerMessage | undefined {
  if (typeof gameNumber !== "number" || !Array.isArray(messages)) return undefined;
  const copies = messages.map(readChatCopy);
  const areAll = copies.every((copy) => copy !== undefined);
  return areAll ? { type: "chatCopies", gameNumber, messages: copies } : undefined;
}

function readChatNotice(
  { gameNumber, to, handOvers }: Record<string, unknown>,
): PlayerMessage | undefined {
  if (typeof gameNumber !== "number" || typeof to !== "string" || typeof handOvers !== "number") {
    return undefined;
  }
  return { type: "chatNotice", gameNumber, to, handOvers };
}

function readChatCopy(copy: unknown): ChatCopy | undefined {
  if (!isRecord(copy)) return undefined;
  const { id, to, handOvers, text: typed, age, phase: named } = copy;
  if (!isMessageId(id) || typeof to !== "string" || typeof typed !== "string") return undefined;
  const text = chatText(typed);
  const phase = named === undefined ? undefined : readPhase(named);
  const isBadPhase = named !== undefined && phase === undefined;
  if (text === undefined || typeof handOvers !== "number" || isBadPhase) return undefined;
  if (!isAge(age)) return undefined;
  return { id, to, handOvers, text, age, ...(phase && { phase }) };
}

/** Nothing can have been confirmed in the future. */
function isAge(age: unknown): age is number {
  return Number.isFinite(age) && (age as number) >= 0;
}

function readPhase(phase: unknown): Phase | undefined {
  if (!isRecord(phase)) return undefined;
  const { kind, number } = phase;
  if ((kind !== "day" && kind !== "night") || typeof number !== "number") return undefined;
  return { kind, number };
}

/** Checks only the frame, because the Player accepts a link only from the Moderator's key. */
export function readModeratorMessage(text: string): ModeratorMessage | undefined {
  const parsed = parseJson(text);
  if (!isRecord(parsed)) return undefined;
  const message = parsed as ModeratorMessage;
  return message.type === "view" ? { ...message, view: withHands(message.view) } : message;
}

/** The page of the Moderator may be of an earlier version, which knows no Hands. */
function withHands(view: ChangingView): ChangingView {
  const noHands: HandRecord = { raisedHands: [] };
  return { ...noHands, ...view };
}
