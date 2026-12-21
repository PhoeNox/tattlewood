// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { chunkReader, chunksOf, LONGEST_TEXT } from "./chunks";
import { inbox } from "./inbox";
import { ConnectionFailed, type PeerLink } from "./room";
import type { TurnRelay } from "./turnRelay";

export type CreateConnection = (turnRelay?: TurnRelay) => RTCPeerConnection;

export interface OfferingConnection {
  readonly connection: RTCPeerConnection;
  readonly offer: string;
  readonly accept: (answer: string) => Promise<void>;
  /** Rejects with ConnectionFailed when the connection fails or is closed before it opens. */
  readonly opened: Promise<PeerLink>;
  readonly close: () => void;
}

export interface AnsweringConnection {
  readonly connection: RTCPeerConnection;
  readonly answer: string;
  /** Rejects with ConnectionFailed when the connection fails or is closed before it opens. */
  readonly opened: Promise<PeerLink>;
  readonly close: () => void;
}

export interface AttemptOptions {
  /** Closes the connection at once, also while its addresses are still gathered. */
  readonly aborted?: AbortSignal;
  /** The connection closes when the other side sends a longer one. */
  readonly longestText?: number;
  /**
   * Agrees on more than the channel for texts, just before the offer or the answer is made. The
   * answering side finds there what the other one has offered.
   */
  readonly negotiate?: (connection: RTCPeerConnection) => void;
}

interface Closer {
  readonly closed: Promise<void>;
  readonly close: () => void;
}

export const GATHERING_LIMIT_MS = 5_000;

const CHANNEL_LABEL = "tattlewood";

/** Everything takes the same way, so that addresses are gathered only once for each connection. */
export function createBrowserConnection(turnRelay?: TurnRelay): RTCPeerConnection {
  const iceServers: RTCIceServer[] = [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] },
  ];
  if (turnRelay !== undefined) {
    const { url, username, credential } = turnRelay;
    iceServers.push({ urls: url, username, credential });
  }
  return new RTCPeerConnection({ iceServers, bundlePolicy: "max-bundle" });
}

export async function offerPeerConnection(
  createConnection: CreateConnection,
  turnRelay?: TurnRelay,
  { aborted, longestText, negotiate }: AttemptOptions = {},
): Promise<OfferingConnection> {
  const connection = createdOrFailed(createConnection, turnRelay);
  const closer = closerFor(connection, aborted);
  try {
    const channel = connection.createDataChannel(CHANNEL_LABEL);
    const opened = openedOrFailed(openLink(channel, closer, longestText), closer);
    negotiate?.(connection);
    const offer = await gatherLocalDescription(connection, closer);
    let accepted = false;
    const accept = async (answer: string) => {
      if (!accepted) {
        accepted = true;
        await connection.setRemoteDescription({ type: "answer", sdp: answer }).catch(closer.close);
      }
    };
    return { connection, offer, accept, opened, close: closer.close };
  } catch (cause) {
    closer.close();
    throw new ConnectionFailed("directConnectionFailed", { cause });
  }
}

export async function answerPeerConnection(
  offer: string,
  createConnection: CreateConnection,
  turnRelay?: TurnRelay,
  { aborted, longestText, negotiate }: AttemptOptions = {},
): Promise<AnsweringConnection> {
  let connection: RTCPeerConnection | undefined;
  try {
    aborted?.throwIfAborted();
    connection = createConnection(turnRelay);
    const closer = closerFor(connection, aborted);
    const link = incomingChannel(connection)
      .then((channel) => openLink(channel, closer, longestText));
    const opened = openedOrFailed(link, closer);
    await connection.setRemoteDescription({ type: "offer", sdp: offer });
    negotiate?.(connection);
    const answer = await gatherLocalDescription(connection, closer);
    return { connection, answer, opened, close: closer.close };
  } catch (cause) {
    connection?.close();
    throw new ConnectionFailed("directConnectionFailed", { cause });
  }
}

function createdOrFailed(
  createConnection: CreateConnection, turnRelay?: TurnRelay,
): RTCPeerConnection {
  try {
    return createConnection(turnRelay);
  } catch (cause) {
    throw new ConnectionFailed("directConnectionFailed", { cause });
  }
}

function closerFor(connection: RTCPeerConnection, aborted?: AbortSignal): Closer {
  let markClosed = () => {};
  const closed = new Promise<void>((resolve) => {
    markClosed = resolve;
  });
  const close = () => {
    markClosed();
    connection.close();
  };
  connection.addEventListener("connectionstatechange", () => {
    if (connection.connectionState === "failed") {
      close();
    }
  });
  aborted?.addEventListener("abort", close, { once: true });
  return { closed, close };
}

/** Sends the addresses together, because every further message would have to pass the relays. */
async function gatherLocalDescription(
  connection: RTCPeerConnection, closer: Closer,
): Promise<string> {
  await connection.setLocalDescription();
  await Promise.race([gatheringComplete(connection), gatheringLimit(), closer.closed]);
  return connection.localDescription?.sdp ?? "";
}

/** An address server that does not answer must not hold back the addresses already found. */
function gatheringLimit(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, GATHERING_LIMIT_MS));
}

function gatheringComplete(connection: RTCPeerConnection): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (connection.iceGatheringState === "complete") {
        resolve();
      }
    };
    connection.addEventListener("icegatheringstatechange", check);
    check();
  });
}

function incomingChannel(connection: RTCPeerConnection): Promise<RTCDataChannel> {
  return new Promise((resolve) => {
    connection.addEventListener("datachannel", (event) => resolve(event.channel), { once: true });
  });
}

function openedOrFailed(link: Promise<PeerLink>, closer: Closer): Promise<PeerLink> {
  const failed = closer.closed.then(() => {
    throw new ConnectionFailed("directConnectionFailed");
  });
  const opened = Promise.race([link, failed]);
  opened.catch(() => {});
  return opened;
}

/** A channel that takes nothing more lacks a part of the text, so only a new link can go on. */
function sendInChunks(channel: RTCDataChannel, text: string, closer: Closer) {
  try {
    chunksOf(text).forEach((chunk) => channel.send(chunk));
  } catch {
    closer.close();
  }
}

function openLink(
  channel: RTCDataChannel, closer: Closer, longestText = LONGEST_TEXT,
): Promise<PeerLink> {
  const received = inbox();
  const readChunk = chunkReader(received.deliver, closer.close, longestText);
  channel.addEventListener("message", (event) => {
    if (typeof event.data === "string") {
      readChunk(event.data);
    }
  });
  channel.addEventListener("close", closer.close);
  const link: PeerLink = {
    send: (text) => {
      if (channel.readyState === "open") {
        sendInChunks(channel, text, closer);
      }
    },
    onMessage: received.listen,
    closed: closer.closed,
    close: closer.close,
  };
  return new Promise((resolve) => {
    if (channel.readyState === "open") {
      resolve(link);
    } else {
      channel.addEventListener("open", () => resolve(link), { once: true });
    }
  });
}
