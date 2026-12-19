// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  answerPeerConnection, createBrowserConnection, offerPeerConnection, type CreateConnection,
} from "../connection/peerConnection";
import { ConnectionFailed, type PeerLink } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import { writable } from "../session/readable";
import type { LinkState, MediaAdapters, MediaLink, SignalPath } from "./mediaLink";

type OpenConnection = (
  createConnection: CreateConnection,
  signals: SignalPath,
  aborted: AbortSignal,
  turnRelay?: TurnRelay,
) => Promise<PeerLink>;

/** Whoever sends longer texts is cut off, so that they cannot fill the memory of this page. */
export const LONGEST_MESSAGE = 1_000;

/**
 * Chromium refuses the 501st connection of a page and counts closed ones until it has collected
 * them, which can take many minutes. The rest is left to the connections that carry the game.
 */
export const MOST_CONNECTIONS = 300;

export const browserMedia = mediaOver(createBrowserConnection);

export function mediaOver(createAny: CreateConnection): MediaAdapters {
  const createConnection = leavingRoom(createAny);
  return {
    connect: (role, signals, turnRelay) => {
      const open = role === "offering" ? offer : answer;
      const closing = new AbortController();
      const opened = open(createConnection, signals, closing.signal, turnRelay);
      return linkOver(opened, closing);
    },
  };
}

/** Refuses to create more connections than MOST_CONNECTIONS that are not collected yet. */
function leavingRoom(createConnection: CreateConnection): CreateConnection {
  let counted = 0;
  const collected = new FinalizationRegistry(() => (counted -= 1));
  return (turnRelay) => {
    if (counted >= MOST_CONNECTIONS) {
      throw new Error("The browser still counts too many connections");
    }
    const connection = createConnection(turnRelay);
    counted += 1;
    collected.register(connection, undefined);
    return connection;
  };
}

const offer: OpenConnection = async (createConnection, signals, aborted, turnRelay) => {
  const connection = await offerPeerConnection(createConnection, turnRelay, {
    aborted, longestText: LONGEST_MESSAGE,
  });
  signals.onSignal((answer) => void connection.accept(answer));
  signals.send(connection.offer);
  return connection.opened;
};

const answer: OpenConnection = async (createConnection, signals, aborted, turnRelay) => {
  const offer = await new Promise<string>((resolve) => signals.onSignal(resolve));
  const connection = await answerPeerConnection(offer, createConnection, turnRelay, {
    aborted, longestText: LONGEST_MESSAGE,
  });
  signals.send(connection.answer);
  return connection.opened;
};

/** Nothing is said over these links yet; without a listener they would keep every message. */
function dropMessage() {}

function linkOver(opened: Promise<PeerLink>, closing: AbortController): MediaLink {
  const state = writable<LinkState>("connecting");

  async function follow() {
    try {
      const link = await opened;
      link.onMessage(dropMessage);
      state.set("connected");
      await link.closed;
      state.set("failed");
    } catch (error) {
      state.set("failed");
      if (!(error instanceof ConnectionFailed || closing.signal.aborted)) throw error;
    }
  }

  void follow();

  return { state, close: () => closing.abort() };
}
