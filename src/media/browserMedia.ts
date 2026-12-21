// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  answerPeerConnection, createBrowserConnection, offerPeerConnection, type CreateConnection,
} from "../connection/peerConnection";
import { ConnectionFailed, type PeerLink } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import { isRecord, parseJson } from "../json";
import { writable } from "../session/readable";
import { browserDevices } from "./browserDevices";
import type {
  ConnectMedia, LinkState, MediaAdapters, MediaLink, MediaStatus, SentMedia, SignalPath,
} from "./mediaLink";

/** An open connection that carries the status as texts, and pictures both ways. */
interface MediaConnection {
  readonly link: PeerLink;
  readonly pictures: RTCRtpTransceiver;
}

type OpenConnection = (
  createConnection: CreateConnection,
  signals: SignalPath,
  aborted: AbortSignal,
  turnRelay?: TurnRelay,
) => Promise<MediaConnection>;

/** Whoever sends longer texts is cut off, so that they cannot fill the memory of this page. */
export const LONGEST_MESSAGE = 1_000;

/**
 * Chromium refuses the 501st connection of a page and counts closed ones until it has collected
 * them, which can take many minutes. The rest is left to the connections that carry the game.
 */
export const MOST_CONNECTIONS = 300;

export const browserMedia: MediaAdapters = {
  connect: connectOver(createBrowserConnection),
  devices: browserDevices,
};

export function connectOver(createAny: CreateConnection): ConnectMedia {
  const createConnection = leavingRoom(createAny);
  return (role, signals, turnRelay) => {
    const open = role === "offering" ? offer : answer;
    const closing = new AbortController();
    const opened = open(createConnection, signals, closing.signal, turnRelay);
    return linkOver(opened, closing);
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
  const { connection, offer, accept, opened } = await offerPeerConnection(
    createConnection, turnRelay, { aborted, longestText: LONGEST_MESSAGE, negotiate: offerMedia },
  );
  signals.onSignal((answer) => void accept(answer));
  signals.send(offer);
  return { link: await opened, pictures: wayForPictures(connection) };
};

const answer: OpenConnection = async (createConnection, signals, aborted, turnRelay) => {
  const offer = await new Promise<string>((resolve) => signals.onSignal(resolve));
  const { connection, answer, opened } = await answerPeerConnection(
    offer, createConnection, turnRelay,
    { aborted, longestText: LONGEST_MESSAGE, negotiate: acceptMedia },
  );
  signals.send(answer);
  return { link: await opened, pictures: wayForPictures(connection) };
};

/**
 * Sound and pictures are agreed on once, before there are any, so that turning a device on or off
 * only swaps what is sent.
 */
function offerMedia(connection: RTCPeerConnection) {
  connection.addTransceiver("audio");
  connection.addTransceiver("video");
}

function acceptMedia(connection: RTCPeerConnection) {
  connection.getTransceivers().forEach((transceiver) => (transceiver.direction = "sendrecv"));
  wayForPictures(connection);
}

function wayForPictures(connection: RTCPeerConnection): RTCRtpTransceiver {
  const pictures = connection.getTransceivers()
    .find(({ receiver }) => receiver.track.kind === "video");
  if (pictures === undefined) throw new Error("The other side offers no way for pictures");
  return pictures;
}

function linkOver(opened: Promise<MediaConnection>, closing: AbortController): MediaLink {
  const state = writable<LinkState>("connecting");
  const received = writable<SentMedia>({});
  let open: MediaConnection | undefined;
  let hear: (status: MediaStatus) => void = () => {};

  async function follow() {
    try {
      open = await opened;
      const { link, pictures } = open;
      link.onMessage(hearText);
      const picture = new MediaStream([pictures.receiver.track]);
      received.set({ picture });
      state.set("connected");
      await link.closed;
      state.set("failed");
    } catch (error) {
      state.set("failed");
      if (!(error instanceof ConnectionFailed || closing.signal.aborted)) throw error;
    }
  }

  function hearText(text: string) {
    const status = readStatus(text);
    if (status !== undefined) hear(status);
  }

  function close() {
    closing.abort();
  }

  /** A connection that cannot take the picture gives way to a new one. */
  function send({ picture }: SentMedia) {
    const track = picture?.getVideoTracks()[0] ?? null;
    open?.pictures.sender.replaceTrack(track).catch(close);
  }

  void follow();

  return {
    state,
    received,
    send,
    tell: (status) => open?.link.send(writeStatus(status)),
    onStatus: (listener) => (hear = listener),
    close,
  };
}

function writeStatus(status: MediaStatus): string {
  return JSON.stringify(status);
}

function readStatus(text: string): MediaStatus | undefined {
  const status = parseJson(text);
  if (!isRecord(status)) return undefined;
  const { cameraOn, camerasHidden } = status;
  return typeof cameraOn === "boolean" && typeof camerasHidden === "boolean"
    ? { cameraOn, camerasHidden }
    : undefined;
}
