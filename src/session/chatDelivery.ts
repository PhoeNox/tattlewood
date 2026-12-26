// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { lockByRules } from "../chat/chatRules";
import {
  chatsAfter, goesToModerator, isBetweenPlayers, messageIn, type ChatMessage, type ChatPartner,
  type Chats, type MessageId,
} from "../chat/chats";
import { chatsViewOf, nothingOfChats, type ChatsView, type Reach } from "../chat/chatsView";
import { chatText } from "../chat/chatText";
import type { DirectMessage } from "../chat/directMessage";
import { personOf, type Presence } from "../media/presence";
import { playerNameAt, type SeatId } from "../table/game";
import { isStillSeated, occupantsOf } from "../table/occupant";
import type { PersonId } from "../table/person";
import type { PlayerView } from "../table/playerView";
import type { ChatModeratorMessage, ChatPlayerMessage } from "./messages";
import type { SeatChatsEvent } from "./seatChats";

/** The direct connections of this page. */
export interface Connections {
  /** Only one page of the Seat does at a time, and only that one has any. */
  readonly takesPart: boolean;
  /** Everyone else who takes part. */
  readonly others: readonly { readonly presence: Presence; readonly isConnected: boolean }[];
}

/** What a Player's page knows, beside its Chats, that decides about the delivery in them. */
export interface ChatDelivery {
  /** Missing until the first view of the Seat that this page has now. */
  readonly view?: PlayerView;
  readonly isModeratorHere: boolean;
  readonly connections: Connections;
  /** Of the attempts to send a message that may still be under way. */
  readonly limits: readonly AttemptLimit[];
  /** By the steady clock; until then a batch of copies waits for the word of the Moderator. */
  readonly copiesAwaitedUntil?: number;
}

/** By the steady clock, when the attempt counts as failed unless the message has arrived. */
interface AttemptLimit {
  readonly id: MessageId;
  readonly attempt: number;
  readonly at: number;
}

/** A message that no confirmation has come for within this time counts as not delivered. */
export const DELIVERY_LIMIT_MS = 10_000;

/** The Moderator's browser gives no answer to a batch that is over its limit. */
const COPIES_RETRY_MS = 10_000;

export type FromModerator = Exclude<ChatModeratorMessage, { type: "envelope" }>;

export type DeliveryEvent =
  /** The page has another Seat or none, of which there was no view yet. */
  | { readonly type: "seatChanged" }
  /** Of the table that the Chats given with it are at. */
  | { readonly type: "view"; readonly view: PlayerView }
  | { readonly type: "linkLost" }
  | { readonly type: "fromModerator"; readonly message: FromModerator }
  | { readonly type: "connections"; readonly connections: Connections }
  | { readonly type: "heard"; readonly from: PersonId; readonly message: DirectMessage }
  | { readonly type: "write"; readonly to: ChatPartner; readonly text: string }
  | { readonly type: "writeAgain"; readonly id: MessageId }
  /** What nextDueOf has told of is due. */
  | { readonly type: "time" };

export interface DeliveryMoment {
  /** By the system clock, which the time of a confirmation goes by. */
  readonly now: number;
  /** By the steady clock, which all limits go by. */
  readonly steadyNow: number;
  readonly newId: () => MessageId;
}

export interface ToPlayer {
  readonly to: SeatId;
  readonly message: DirectMessage;
}

export interface DeliveryOutcome {
  readonly delivery: ChatDelivery;
  /** Of the Chats, one after another. */
  readonly changes: readonly SeatChatsEvent[];
  readonly toPlayers: readonly ToPlayer[];
  readonly toModerator: readonly ChatPlayerMessage[];
}

export const noDelivery: ChatDelivery = {
  isModeratorHere: false, connections: { takesPart: false, others: [] }, limits: [],
};

interface Step extends DeliveryOutcome {
  /** With all changes so far. */
  readonly chats: Chats;
}

/**
 * Decides what becomes of the messages that the Player at this page writes and is written: when one
 * has failed, is confirmed, copied to the Moderator, sent again or announced by an Envelope.
 */
export function deliveryAfter(
  before: ChatDelivery, chats: Chats, event: DeliveryEvent, moment: DeliveryMoment,
): DeliveryOutcome {
  const start: Step = { delivery: before, chats, changes: [], toPlayers: [], toModerator: [] };
  const taken = takeIn(start, event, moment);
  const isNewlyActive = isActive(taken.delivery) && !isActive(before);
  const settled = isNewlyActive ? withLostFailed(taken) : taken;
  return withCopiesSent(settled, moment);
}

/** When time has to be told of next, by the steady clock. */
export function nextDueOf({ limits, copiesAwaitedUntil }: ChatDelivery): number | undefined {
  const next = Math.min(...limits.map(({ at }) => at), copiesAwaitedUntil ?? Infinity);
  return next === Infinity ? undefined : next;
}

/** Whether this page is the one of its Seat that delivers. */
function isActive({ view, connections }: ChatDelivery): boolean {
  return view !== undefined && connections.takesPart;
}

/**
 * Once this page is active, no other page of the Seat is, so what is still under way between two
 * Players was sent before a reload or by a page that is gone.
 */
function withLostFailed(step: Step): Step {
  const ids = step.chats.messages.filter(isBetweenPlayers).map(({ id }) => id);
  return changing(step, { type: "failed", ids });
}

/**
 * Sends all that are due in one batch, which counts as one against the limit of copies, however
 * long the Moderator was away. Only one batch at a time awaits their word, and only the active page
 * sends any, so that no other tab of the Seat sends them as well.
 */
function withCopiesSent(step: Step, { now, steadyNow }: DeliveryMoment): Step {
  const { delivery, chats: { gameNumber, handOvers } } = step;
  const maySend = isActive(delivery) && delivery.isModeratorHere;
  if (!maySend || delivery.copiesAwaitedUntil !== undefined) return step;
  const due = step.chats.messages.filter(({ copyDue }) => copyDue);
  if (due.length === 0) return step;
  const messages = due.map(({ id, to, text, phase, confirmedAt }) => {
    // the clock may have been set back since
    const age = Math.max(0, now - confirmedAt!);
    return { id, to, handOvers: handOvers[to], text, phase, age };
  });
  const awaiting = knowing(step, { copiesAwaitedUntil: steadyNow + COPIES_RETRY_MS });
  return tellingModerator(awaiting, { type: "chatCopies", gameNumber, messages });
}

function takeIn(step: Step, event: DeliveryEvent, moment: DeliveryMoment): Step {
  switch (event.type) {
    case "seatChanged": return knowing(step, { view: undefined });
    case "view": return knowing(step, { view: event.view, isModeratorHere: true });
    // what was under way on a lost link may never have arrived
    case "linkLost":
      return knowing(step, { isModeratorHere: false, copiesAwaitedUntil: undefined });
    case "fromModerator": return takeFromModerator(step, event.message);
    case "connections": return knowing(step, { connections: event.connections });
    case "heard": return hear(step, event.from, event.message, moment);
    case "write": return write(step, event.to, event.text, moment);
    case "writeAgain": return writeAgain(step, event.id, moment);
    case "time": return passTime(step, moment);
  }
}

function knowing(step: Step, known: Partial<ChatDelivery>): Step {
  return { ...step, delivery: { ...step.delivery, ...known } };
}

function changing(step: Step, change: SeatChatsEvent): Step {
  const chats = chatsAfter(step.chats, change);
  return { ...step, chats, changes: [...step.changes, change] };
}

function tellingPlayer(step: Step, to: SeatId, message: DirectMessage): Step {
  return { ...step, toPlayers: [...step.toPlayers, { to, message }] };
}

function tellingModerator(step: Step, message: ChatPlayerMessage): Step {
  return { ...step, toModerator: [...step.toModerator, message] };
}

function takeFromModerator(step: Step, message: FromModerator): Step {
  switch (message.type) {
    case "chats": return changing(step, { type: "told", messages: message.messages });
    case "chat": return changing(step, { type: "message", message: message.message });
    case "chatCopiesTaken": {
      const answered = knowing(step, { copiesAwaitedUntil: undefined });
      return changing(answered, { type: "copied", ids: message.ids });
    }
  }
}

function hear(step: Step, from: PersonId, message: DirectMessage, moment: DeliveryMoment): Step {
  const { delivery, delivery: { view }, chats } = step;
  const sender = delivery.connections.others.find(({ presence }) => personOf(presence) === from);
  if (view === undefined || sender === undefined) return step;
  if (!isKnownPerson(delivery, chats, sender.presence)) return step;
  return message.type === "taken"
    ? takeConfirmation(step, view, from, message.id, moment)
    : takeMessage(step, view, from, message);
}

/** Nobody is told why a message is refused; it ends as not delivered. */
function takeMessage(
  step: Step, view: PlayerView, from: SeatId,
  { id, gameNumber, text, readAlong }: Extract<DirectMessage, { type: "message" }>,
): Step {
  if (gameNumber !== view.gameNumber) return step;
  const { ownSeat, seats, phase } = view;
  const known = messageIn(step.chats.messages, ownSeat, from, id);
  // also for one written again, because the confirmation may have been lost
  const confirming = (next: Step) => tellingPlayer(next, from, { type: "taken", id });
  if (known !== undefined) return known.from === from ? confirming(step) : step;
  if (lockByRules(view, from, ownSeat) !== undefined) return step;
  const senderName = playerNameAt(seats, from);
  const message: ChatMessage = { id, from, to: ownSeat, senderName, text, phase, readAlong };
  const shown = changing(step, { type: "message", message });
  return confirming(shown);
}

function takeConfirmation(
  step: Step, view: PlayerView, from: SeatId, id: MessageId, { now }: DeliveryMoment,
): Step {
  const awaited = step.chats.messages.find((message) =>
    message.id === id && message.to === from && message.delivery !== undefined);
  if (awaited === undefined) return step;
  const { phase } = view;
  const arrived = changing(step, { type: "delivered", id, phase, confirmedAt: now });
  return withNotice(arrived, view, awaited);
}

/** Left out while the Moderator is offline, and not made up for. */
function withNotice(step: Step, view: PlayerView, { to, mayBeNoticed }: ChatMessage): Step {
  const isSeen = view.chatSettings.players.noticedBy === "everyone";
  if (!mayBeNoticed || !isSeen || !step.delivery.isModeratorHere) return step;
  const { gameNumber, handOvers } = step.chats;
  return tellingModerator(step, { type: "chatNotice", gameNumber, to, handOvers: handOvers[to] });
}

function write(step: Step, to: ChatPartner, typed: string, moment: DeliveryMoment): Step {
  const { view } = step.delivery;
  const text = chatText(typed);
  if (text === undefined || view === undefined || !isOpen(step, to)) return step;
  const { ownSeat, seats } = view;
  const senderName = playerNameAt(seats, ownSeat);
  const { readBy, noticedBy } = view.chatSettings.players;
  const isBetweenTwo = !goesToModerator(to);
  const readAlong = isBetweenTwo ? readBy === "moderatorToo" : undefined;
  const mayBeNoticed = isBetweenTwo ? noticedBy === "everyone" : undefined;
  const id = moment.newId();
  const message = { id, from: ownSeat, to, senderName, text, readAlong, mayBeNoticed };
  return send(step, message, moment);
}

function writeAgain(step: Step, id: MessageId, moment: DeliveryMoment): Step {
  const failed = step.chats.messages.find(
    (message) => message.id === id && message.delivery === "failed",
  );
  return failed === undefined || !isOpen(step, failed.to) ? step : send(step, failed, moment);
}

/**
 * Shows the message at once. The Moderator's browser confirms it by sending it back, that of
 * another Player with its id.
 */
function send(step: Step, message: ChatMessage, { steadyNow }: DeliveryMoment): Step {
  const { id, to, text, readAlong = false } = message;
  const attempt = (message.attempt ?? 0) + 1;
  const limit = { id, attempt, at: steadyNow + DELIVERY_LIMIT_MS };
  const limited = knowing(step, { limits: [...step.delivery.limits, limit] });
  const underWay: ChatMessage = { ...message, delivery: "underWay", attempt };
  const shown = changing(limited, { type: "message", message: underWay });
  if (goesToModerator(to)) return tellingModerator(shown, { type: "chat", id, to, text });
  const { gameNumber } = step.chats;
  return tellingPlayer(shown, to, { type: "message", id, gameNumber, text, readAlong });
}

/** Fails no message that any tab of the Seat has sent again since. */
function passTime(step: Step, { steadyNow }: DeliveryMoment): Step {
  const { limits, copiesAwaitedUntil } = step.delivery;
  const over = limits.filter(({ at }) => at <= steadyNow);
  const left = limits.filter((limit) => !over.includes(limit));
  const isLatest = ({ id, attempt }: AttemptLimit) =>
    step.chats.messages.some((message) => message.id === id && message.attempt === attempt);
  const ids = over.filter(isLatest).map(({ id }) => id);
  const isAnswerLate = copiesAwaitedUntil !== undefined && copiesAwaitedUntil <= steadyNow;
  const inTime = knowing(step, {
    limits: left, copiesAwaitedUntil: isAnswerLate ? undefined : copiesAwaitedUntil,
  });
  return changing(inTime, { type: "failed", ids });
}

function isOpen({ delivery, chats }: Step, to: ChatPartner): boolean {
  const { own } = playerChatsView(delivery, chats);
  return own.some(({ partner, lock }) => partner === to && lock === undefined);
}

/** What the page shows of its Chats. */
export function playerChatsView(delivery: ChatDelivery, chats: Chats): ChatsView {
  const { view } = delivery;
  if (view === undefined) return nothingOfChats;
  const reach = reachOf(delivery, chats);
  return chatsViewOf(chats, view, view.ownSeat, reach);
}

function reachOf(delivery: ChatDelivery, chats: Chats): Reach {
  const { isModeratorHere, connections: { takesPart, others } } = delivery;
  const connected = others.filter(({ presence, isConnected }) =>
    isConnected && isKnownPerson(delivery, chats, presence));
  return {
    moderator: isModeratorHere,
    takesPart,
    present: others.map(({ presence }) => personOf(presence)),
    connected: connected.map(({ presence }) => personOf(presence)),
  };
}

/**
 * Whether that Presence is of the Occupant whom both the view and the Chats have at the Seat.
 * After a hand-over the direct connection to the new person may be there before the view that
 * tells of them, and another tab may have heard of them before this one.
 */
function isKnownPerson(
  { view }: ChatDelivery, chats: Chats, { seat, handOvers }: Presence,
): boolean {
  if (seat === undefined || view === undefined) return false;
  const occupant = { seat, handOvers };
  const inView = occupantsOf(view.seats);
  return isStillSeated(chats.handOvers, occupant) && isStillSeated(inView, occupant);
}
