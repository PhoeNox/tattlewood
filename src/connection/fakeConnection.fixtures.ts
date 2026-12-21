// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TurnRelay } from "./turnRelay";

export interface FakeConnectionOptions {
  /** Offer and answer are exchanged, but the direct connection never opens. */
  blocked?: boolean;
  gathersForever?: boolean;
  /** Codecs can be preferred in no way, or the list of them is refused. */
  codecPreferences?: "missing" | "refused";
}

/** As in Chromium. */
const LARGEST_MESSAGE_BYTES = 256 * 1024;

class FakeChannel extends EventTarget {
  readyState: RTCDataChannelState = "connecting";
  peer?: FakeChannel;

  send(data: unknown) {
    const bytes = typeof data === "string" ? new TextEncoder().encode(data).length : 0;
    if (bytes > LARGEST_MESSAGE_BYTES) throw new TypeError("The message is too large");
    const event = new MessageEvent("message", { data });
    queueMicrotask(() => this.peer?.dispatchEvent(event));
  }

  open() {
    this.readyState = "open";
    this.dispatchEvent(new Event("open"));
  }

  close() {
    if (this.readyState !== "closed") {
      this.readyState = "closed";
      this.dispatchEvent(new Event("close"));
      this.peer?.close();
    }
  }
}

/** As Chromium describes it. */
const offeredCodec = ["a=rtpmap:111 opus/48000/2", "a=fmtp:111 minptime=10;useinbandfec=1"];

/** Whatever else was changed on the way makes a description unusable. */
function isBy({ sdp }: FakeConnection, description: RTCSessionDescriptionInit): boolean {
  const withoutParameters = (text?: string) => text?.replace(/^a=fmtp:.*$/m, "");
  return withoutParameters(sdp) === withoutParameters(description.sdp);
}

/** Sends and receives one kind of media, as far as both sides have agreed on it. */
class FakeTransceiver {
  direction: RTCRtpTransceiverDirection;
  private parameters = { encodings: [{}] } as unknown as RTCRtpSendParameters;
  partner?: FakeTransceiver;
  /** How often the encodings of the sender were set. */
  parametersSet = 0;
  /** What was last preferred, in this order; the connection keeps its own order until then. */
  codecPreferences?: readonly RTCRtpCodec[];
  readonly receiver: { readonly track: { readonly kind: string } };
  readonly sender = {
    track: null as MediaStreamTrack | null,
    replaceTrack: (track: MediaStreamTrack | null) => {
      this.sender.track = track;
      return Promise.resolve();
    },
    getParameters: () => this.parameters,
    setParameters: (parameters: RTCRtpSendParameters) => {
      this.parameters = parameters;
      this.parametersSet += 1;
      return Promise.resolve();
    },
  };

  constructor(kind: string, direction: RTCRtpTransceiverDirection, options: FakeConnectionOptions) {
    this.direction = direction;
    this.receiver = { track: { kind } };
    if (options.codecPreferences === "missing") {
      Object.assign(this, { setCodecPreferences: undefined });
    }
    if (options.codecPreferences === "refused") {
      this.setCodecPreferences = () => {
        throw new DOMException("Not offered", "InvalidModificationError");
      };
    }
  }

  setCodecPreferences(codecs: readonly RTCRtpCodec[]) {
    this.codecPreferences = codecs;
  }

  /** What the other side sends at the moment. */
  arriving(): MediaStreamTrack | null {
    const isAgreed = this.direction === "sendrecv" && this.partner?.direction === "sendrecv";
    return isAgreed ? this.partner?.sender.track ?? null : null;
  }
}

export class FakeConnection extends EventTarget {
  iceGatheringState: RTCIceGatheringState = "new";
  connectionState: RTCPeerConnectionState = "new";
  localDescription: RTCSessionDescriptionInit | null = null;
  remoteDescription: RTCSessionDescriptionInit | null = null;
  readonly channel = new FakeChannel();
  readonly transceivers: FakeTransceiver[] = [];
  readonly sdp: string;
  readonly turnRelay?: TurnRelay;
  private readonly all: FakeConnection[];
  private readonly options: FakeConnectionOptions;

  constructor(all: FakeConnection[], options: FakeConnectionOptions, turnRelay?: TurnRelay) {
    super();
    this.all = all;
    this.options = options;
    this.turnRelay = turnRelay;
    this.sdp = [`sdp of connection ${all.length}`, ...offeredCodec, ""].join("\r\n");
  }

  createDataChannel() {
    return this.channel;
  }

  addTransceiver(kind: string) {
    const transceiver = new FakeTransceiver(kind, "sendrecv", this.options);
    this.transceivers.push(transceiver);
    return transceiver;
  }

  getTransceivers() {
    return this.transceivers;
  }

  /** What arrives of this kind of media at the moment. */
  arriving(kind: "audio" | "video") {
    return this.transceivers.find(({ receiver }) => receiver.track.kind === kind)?.arriving();
  }

  setLocalDescription() {
    const type = this.remoteDescription === null ? "offer" : "answer";
    this.localDescription = { type, sdp: `${this.sdp}, still gathering` };
    this.iceGatheringState = "gathering";
    if (this.options.gathersForever) {
      return Promise.resolve();
    }
    queueMicrotask(() => {
      this.localDescription = { type, sdp: this.sdp };
      this.iceGatheringState = "complete";
      this.dispatchEvent(new Event("icegatheringstatechange"));
    });
    return Promise.resolve();
  }

  setRemoteDescription(description: RTCSessionDescriptionInit) {
    const peer = this.all.find((other) => isBy(other, description));
    if (peer === undefined || this.remoteDescription !== null) {
      return Promise.reject(new Error("unusable description"));
    }
    this.remoteDescription = description;
    if (description.type === "offer") {
      this.takeOverTransceivers(peer);
    }
    const answersThis = peer.remoteDescription !== null && isBy(this, peer.remoteDescription);
    if (description.type === "answer" && answersThis && !this.options.blocked) {
      this.connectTo(peer);
    }
    return Promise.resolve();
  }

  /** As in a browser, the answering side only receives unless it says otherwise. */
  private takeOverTransceivers(peer: FakeConnection) {
    for (const offered of peer.transceivers) {
      const { kind } = offered.receiver.track;
      const transceiver = new FakeTransceiver(kind, "recvonly", this.options);
      transceiver.partner = offered;
      offered.partner = transceiver;
      this.transceivers.push(transceiver);
    }
  }

  private connectTo(peer: FakeConnection) {
    this.channel.peer = peer.channel;
    peer.channel.peer = this.channel;
    const arrival = Object.assign(new Event("datachannel"), { channel: peer.channel });
    queueMicrotask(() => {
      peer.dispatchEvent(arrival);
      peer.channel.open();
      this.channel.open();
    });
  }

  fail() {
    this.connectionState = "failed";
    this.dispatchEvent(new Event("connectionstatechange"));
  }

  close() {
    this.connectionState = "closed";
    this.channel.close();
  }
}

export interface FakeConnections {
  readonly all: FakeConnection[];
  readonly create: (turnRelay?: TurnRelay) => RTCPeerConnection;
}

/** Connections that find each other through their session descriptions. */
export function fakeConnections(options: FakeConnectionOptions = {}): FakeConnections {
  const all: FakeConnection[] = [];
  const create = (turnRelay?: TurnRelay) => {
    const connection = new FakeConnection(all, options, turnRelay);
    all.push(connection);
    return connection as unknown as RTCPeerConnection;
  };
  return { all, create };
}
