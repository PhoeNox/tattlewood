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
import { isSamePictureSize, type PictureSize } from "./pictureSize";
import type {
  ConnectMedia, LinkState, MediaAdapters, MediaLink, MediaStatus, SentMedia, SignalPath,
} from "./mediaLink";

/** An open connection that carries the status and other texts, and sound and pictures both ways. */
interface MediaConnection {
  readonly link: PeerLink;
  readonly sounds: RTCRtpTransceiver;
  readonly pictures: RTCRtpTransceiver;
}

type OpenConnection = (
  createConnection: CreateConnection,
  signals: SignalPath,
  aborted: AbortSignal,
  turnRelay?: TurnRelay,
) => Promise<MediaConnection>;

/**
 * Whoever sends longer messages is cut off, so that they cannot fill the memory of this page. Room
 * for a record with 500 characters that all have to be escaped, and then escaped once more.
 */
export const LONGEST_MESSAGE = 4_000;

/**
 * Chromium refuses the 501st connection of a page and counts closed ones until it has collected
 * them, which can take many minutes.
 */
const CHROMIUM_CONNECTIONS = 500;

const LEFT_FOR_THE_GAME = 200;

export const MOST_CONNECTIONS = CHROMIUM_CONNECTIONS - LEFT_FOR_THE_GAME;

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
  signals.send(suppressingSilence(offer));
  return { link: await opened, ...waysThrough(connection) };
};

const answer: OpenConnection = async (createConnection, signals, aborted, turnRelay) => {
  const offer = await new Promise<string>((resolve) => signals.onSignal(resolve));
  const { connection, answer, opened } = await answerPeerConnection(
    offer, createConnection, turnRelay,
    { aborted, longestText: LONGEST_MESSAGE, negotiate: acceptMedia },
  );
  signals.send(suppressingSilence(answer));
  return { link: await opened, ...waysThrough(connection) };
};

/**
 * Asks the other side to send almost nothing while it is silent (DTX). Browsers have no other way
 * to ask for it than the parameters of Opus in the description that the other side gets.
 */
function suppressingSilence(description: string): string {
  const opus = /^a=rtpmap:(\d+) opus\//im.exec(description)?.[1];
  const parameters = new RegExp(`^a=fmtp:${opus} .*$`, "m");
  return description.replace(parameters, "$&;usedtx=1");
}

/**
 * Sound and pictures are agreed on once, before there are any, so that turning a device on or off
 * only swaps what is sent.
 */
function offerMedia(connection: RTCPeerConnection) {
  connection.addTransceiver("audio");
  const pictures = connection.addTransceiver("video");
  useVp8(pictures);
}

function acceptMedia(connection: RTCPeerConnection) {
  connection.getTransceivers().forEach((transceiver) => (transceiver.direction = "sendrecv"));
  const { pictures } = waysThrough(connection);
  useVp8(pictures);
}

/**
 * Pictures use VP8 because it costs little CPU. A browser that cannot be asked, or refuses, opens
 * the connection with its own codecs, because the choice is only a preference.
 */
function useVp8(pictures: RTCRtpTransceiver) {
  const canBeAsked = typeof RTCRtpSender.getCapabilities === "function"
    && typeof pictures.setCodecPreferences === "function";
  if (!canBeAsked) return;
  try {
    preferVp8(pictures);
  } catch (refusal) {
    if (!(refusal instanceof DOMException)) throw refusal;
  }
}

/** What only repairs lost packets stays on offer. */
function preferVp8(pictures: RTCRtpTransceiver) {
  const { codecs } = RTCRtpSender.getCapabilities("video") ?? { codecs: [] };
  const isRepair = ({ mimeType }: RTCRtpCodec) => /\/(rtx|red|ulpfec|flexfec-03)$/i.test(mimeType);
  const isVp8 = ({ mimeType }: RTCRtpCodec) => mimeType.toLowerCase() === "video/vp8";
  const wanted = codecs.filter((codec) => isVp8(codec) || isRepair(codec));
  if (wanted.some(isVp8)) pictures.setCodecPreferences(wanted);
}

function waysThrough(connection: RTCPeerConnection): Pick<MediaConnection, "sounds" | "pictures"> {
  return { sounds: wayFor("audio", connection), pictures: wayFor("video", connection) };
}

function wayFor(kind: "audio" | "video", connection: RTCPeerConnection): RTCRtpTransceiver {
  const way = connection.getTransceivers().find(({ receiver }) => receiver.track.kind === kind);
  if (way === undefined) throw new Error(`The other side offers no way for ${kind}`);
  return way;
}

/**
 * When the connection is too slow for both, the voice goes before the picture. A browser that
 * refuses this still sends both.
 */
async function preferSound({ sender }: RTCRtpTransceiver) {
  const parameters = sender.getParameters();
  parameters.encodings.forEach((encoding) => {
    encoding.priority = "high";
    encoding.networkPriority = "high";
  });
  await sender.setParameters(parameters).catch(() => {});
}

/**
 * Every receiver gets the picture as it is captured, within the bitrate that suits its size; the
 * browser neither scales it down for any of them nor takes more of the connection.
 */
async function limitPicture({ sender }: RTCRtpTransceiver, { frameRate, maxBitrate }: PictureSize) {
  const parameters = sender.getParameters();
  parameters.encodings.forEach((encoding) => {
    encoding.maxBitrate = maxBitrate;
    encoding.maxFramerate = frameRate;
    encoding.scaleResolutionDownBy = 1;
  });
  await sender.setParameters(parameters).catch(() => {});
}

function linkOver(opened: Promise<MediaConnection>, closing: AbortController): MediaLink {
  const state = writable<LinkState>("connecting");
  const received = writable<SentMedia>({});
  let open: MediaConnection | undefined;
  let hear: (status: MediaStatus) => void = () => {};
  let hearText: (text: string) => void = () => {};
  let limited: PictureSize | undefined;

  async function follow() {
    try {
      open = await opened;
      const { link, sounds, pictures } = open;
      void preferSound(sounds);
      const sound = new MediaStream([sounds.receiver.track]);
      const picture = new MediaStream([pictures.receiver.track]);
      received.set({ sound, picture });
      state.set("connected");
      // tells of all that has come in already, which can be answered only now
      link.onMessage(hearMessage);
      await link.closed;
      state.set("failed");
    } catch (error) {
      state.set("failed");
      if (!(error instanceof ConnectionFailed || closing.signal.aborted)) throw error;
    }
  }

  function hearMessage(message: string) {
    const status = readStatus(message);
    if (status !== undefined) hear(status);
    const text = readText(message);
    if (text !== undefined) hearText(text);
  }

  function close() {
    closing.abort();
  }

  /** A connection that cannot take the sound or the picture gives way to a new one. */
  function send({ sound, picture }: SentMedia, size: PictureSize) {
    const soundTrack = sound?.getAudioTracks()[0] ?? null;
    const pictureTrack = picture?.getVideoTracks()[0] ?? null;
    open?.sounds.sender.replaceTrack(soundTrack).catch(close);
    open?.pictures.sender.replaceTrack(pictureTrack).catch(close);
    if (open !== undefined && (limited === undefined || !isSamePictureSize(limited, size))) {
      limited = size;
      void limitPicture(open.pictures, size);
    }
  }

  void follow();

  return {
    state,
    received,
    send,
    tell: (status) => open?.link.send(writeStatus(status)),
    onStatus: (listener) => (hear = listener),
    sendText: (text) => open?.link.send(writeText(text)),
    onText: (listener) => (hearText = listener),
    close,
  };
}

function writeStatus(status: MediaStatus): string {
  return JSON.stringify(status);
}

function readStatus(message: string): MediaStatus | undefined {
  const status = parseJson(message);
  if (!isRecord(status)) return undefined;
  const { microphoneOn, sendsPicture, speaking, camerasHidden } = status;
  return (microphoneOn === undefined || typeof microphoneOn === "boolean")
    && typeof sendsPicture === "boolean"
    && typeof speaking === "boolean"
    && typeof camerasHidden === "boolean"
    ? { microphoneOn, sendsPicture, speaking, camerasHidden }
    : undefined;
}

function writeText(text: string): string {
  return JSON.stringify({ text });
}

function readText(message: string): string | undefined {
  const record = parseJson(message);
  return isRecord(record) && typeof record.text === "string" ? record.text : undefined;
}
