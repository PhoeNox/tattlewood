// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { ChatPartner } from "../chat/chats";
import { nothingOfChats } from "../chat/chatsView";
import { readDirectMessage, writeDirectMessage } from "../chat/directMessage";
import type { OpenMediaMesh } from "../media/mesh";
import { allowance } from "../shared/allowance";
import type { Clock } from "../shared/clock";
import { writable } from "../shared/readable";
import type { SeatId } from "../table/game";
import type { PersonId } from "../table/person";
import type { PlayerView } from "../table/playerView";
import { CHAT_LIMIT, type ChatControls } from "./chatControls";
import {
  deliveryAfter, nextDueOf, noDelivery, playerChatsView, type Connections, type DeliveryEvent,
} from "./chatDelivery";
import { openEnvelopes } from "./envelopes";
import type { SeatProof } from "./gameStorage";
import type { ChatModeratorMessage, PlayerMessage } from "./messages";
import type { PlayerStorage } from "./playerStorage";
import { openSeatChats } from "./seatChats";

/**
 * The Chats of the Player at this page. Those with other Players go over the direct connections,
 * and the browsers of the two keep them. Once a message has arrived, the Moderator's browser is
 * sent a copy of it if it was written while they read along, and a notice of it if everyone was to
 * see who writes to whom then and still is, and no other sign of them.
 */
export interface PlayerChats extends ChatControls {
  /**
   * There is a new link to the Moderator, for the Seat with this proof if the page has one. Its
   * first view may be of an earlier game.
   */
  readonly linkOpened: (proof?: SeatProof) => void;
  readonly linkLost: () => void;
  /** The Moderator has given this page a Seat, whose Chats are kept apart from all others. */
  readonly takeSeat: (proof: SeatProof) => void;
  /**
   * Takes each view; a new game, also after a return, begins with empty Chats, and what was private
   * to a Seat ends when it goes to someone else.
   */
  readonly followTable: (view: PlayerView) => void;
  readonly take: (message: ChatModeratorMessage) => void;
  /** Only what belongs to the own Seat, once it was deleted or handed to someone else. */
  readonly forget: () => void;
  /** What is stored stays as it is, for the next time the page is opened. */
  readonly close: () => void;
}

export function openPlayerChats(
  storage: Pick<PlayerStorage, "chatsOf">,
  clock: Clock,
  mesh: Pick<OpenMediaMesh, "own" | "others" | "sendText" | "onText">,
  say: (message: PlayerMessage) => void,
): PlayerChats {
  let ownProof: SeatProof | undefined;
  let delivery = noDelivery;
  const kept = openSeatChats(storage, show);
  const mayWrite = allowance<SeatId>(clock, CHAT_LIMIT);
  const envelopes = openEnvelopes();
  const chats = writable(nothingOfChats);
  let cancelDue = () => {};

  function happen(event: DeliveryEvent) {
    const before = delivery;
    const known = kept.now();
    const moment = {
      now: clock.now(), steadyNow: clock.steadyNow(), newId: () => crypto.randomUUID(),
    };
    const outcome = deliveryAfter(before, known, event, moment);
    const { changes, toPlayers, toModerator } = outcome;
    delivery = outcome.delivery;
    changes.forEach(kept.change);
    if (delivery !== before) show();
    awaitDue();
    toModerator.forEach(say);
    for (const { to, message } of toPlayers) {
      const text = writeDirectMessage(message);
      mesh.sendText(to, text);
    }
  }

  function show() {
    const known = kept.now();
    const view = playerChatsView(delivery, known);
    chats.set(view);
  }

  /** A timer that fires early finds nothing due and is set anew. */
  function awaitDue() {
    cancelDue();
    const time = nextDueOf(delivery);
    if (time === undefined) return;
    const delay = Math.ceil(time - clock.steadyNow());
    cancelDue = clock.after(delay, () => happen({ type: "time" }));
  }

  function linkOpened(proof?: SeatProof) {
    if (proof !== undefined) takeSeat(proof);
    kept.expectFirstTable();
  }

  function takeSeat(proof: SeatProof) {
    if (proof === ownProof) return;
    ownProof = proof;
    kept.takeSeat(proof);
    happen({ type: "seatChanged" });
  }

  function followTable(view: PlayerView) {
    kept.followTable(view);
    happen({ type: "view", view });
  }

  /** The mesh tells of every word that someone speaks, which changes nothing here. */
  function followMesh() {
    const connections = connectionsNow();
    if (JSON.stringify(connections) === JSON.stringify(delivery.connections)) return;
    happen({ type: "connections", connections });
  }

  function connectionsNow(): Connections {
    const { takesPart } = get(mesh.own);
    const others = get(mesh.others).map(({ presence, connection }) =>
      ({ presence, isConnected: connection === "connected" }));
    return { takesPart, others };
  }

  function take(message: ChatModeratorMessage) {
    if (message.type === "envelope") envelopes.show(message.envelope);
    else happen({ type: "fromModerator", message });
  }

  function hear(from: PersonId, text: string) {
    const message = readDirectMessage(text);
    if (message === undefined || (message.type === "message" && !mayWrite(from))) return;
    happen({ type: "heard", from, message });
  }

  function markRead(partner: ChatPartner) {
    const { view, isModeratorHere } = delivery;
    if (view === undefined) return;
    kept.change({ type: "read", self: view.ownSeat, partner, hasAll: isModeratorHere });
  }

  function forget() {
    kept.forget();
    happen({ type: "seatChanged" });
  }

  function close() {
    cancelDue();
    kept.close();
  }

  mesh.onText(hear);
  mesh.own.subscribe(followMesh);
  mesh.others.subscribe(followMesh);

  return {
    chats,
    write: (to, text) => happen({ type: "write", to, text }),
    writeAgain: (id) => happen({ type: "writeAgain", id }),
    markRead,
    onEnvelope: envelopes.onEnvelope,
    linkOpened,
    linkLost: () => happen({ type: "linkLost" }),
    takeSeat,
    followTable,
    take,
    forget,
    close,
  };
}
