// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { beforeEach, expect, test, vi } from "vitest";
import { fakeConnections, type FakeConnection } from "../connection/fakeConnection.fixtures";
import { inbox } from "../connection/inbox";
import type { CreateConnection } from "../connection/peerConnection";
import type { TurnRelay } from "../connection/turnRelay";
import { connectOver, LONGEST_MESSAGE, MOST_CONNECTIONS } from "./browserMedia";
import type { SignalPath } from "./mediaLink";

const turnRelay: TurnRelay = { url: "turn:turn.example", username: "table", credential: "word" };

class FakeStream {
  readonly tracks: readonly MediaStreamTrack[];

  constructor(tracks: readonly MediaStreamTrack[]) {
    this.tracks = tracks;
  }

  getTracks() {
    return this.tracks;
  }

  getAudioTracks() {
    return this.tracks.filter(({ kind }) => kind === "audio");
  }

  getVideoTracks() {
    return this.tracks.filter(({ kind }) => kind === "video");
  }
}

beforeEach(() => {
  vi.stubGlobal("MediaStream", FakeStream);
  vi.stubGlobal("RTCRtpSender", { getCapabilities: () => ({ codecs }) });
});

const codecs: RTCRtpCodec[] = [
  { mimeType: "video/VP9", clockRate: 90_000 },
  { mimeType: "video/VP8", clockRate: 90_000 },
  { mimeType: "video/H264", clockRate: 90_000 },
  { mimeType: "video/rtx", clockRate: 90_000 },
  { mimeType: "video/ulpfec", clockRate: 90_000 },
];

const size = { width: 640, height: 480, frameRate: 24, maxBitrate: 800_000 };
const smaller = { width: 160, height: 120, frameRate: 15, maxBitrate: 60_000 };

function captured(kind: "audio" | "video", name: string) {
  const track = { id: name, kind } as MediaStreamTrack;
  return { track, stream: new MediaStream([track]) };
}

function connectPair(create: CreateConnection) {
  const toOffering = inbox();
  const toAnswering = inbox();
  const offeringPath: SignalPath = { send: toAnswering.deliver, onSignal: toOffering.listen };
  const answeringPath: SignalPath = { send: toOffering.deliver, onSignal: toAnswering.listen };
  const connect = connectOver(create);
  const links = [
    connect("offering", offeringPath, turnRelay),
    connect("answering", answeringPath, turnRelay),
  ];
  const states = () => links.map((link) => get(link.state));
  return { links, states };
}

function delivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

test("two browsers connect through their signals, with the TURN relay of the Moderator", async () => {
  const connections = fakeConnections();

  const { states } = connectPair(connections.create);
  expect(states()).toEqual(["connecting", "connecting"]);
  await delivered();

  expect(states()).toEqual(["connected", "connected"]);
  const turnRelays = connections.all.map((connection) => connection.turnRelay);
  expect(turnRelays).toEqual([turnRelay, turnRelay]);
});

test("both sides swap their picture and their sound on the open connection, however it was opened", async () => {
  const connections = fakeConnections();
  const { links } = connectPair(connections.create);
  await delivered();
  const [offering, answering] = connections.all;
  const pictures = [captured("video", "offering"), captured("video", "answering")];
  const sounds = [captured("audio", "offering"), captured("audio", "answering")];
  const received = links.map((link) => {
    const { sound, picture } = get(link.received);
    return [sound?.getTracks(), picture?.getTracks()];
  });
  expect(received).toEqual(connections.all.map(({ transceivers }) =>
    transceivers.map(({ receiver }) => [receiver.track])));

  links.forEach((link, index) =>
    link.send({ sound: sounds[index].stream, picture: pictures[index].stream }, size));
  await delivered();
  expect([offering.arriving("audio"), offering.arriving("video")])
    .toEqual([sounds[1].track, pictures[1].track]);
  expect([answering.arriving("audio"), answering.arriving("video")])
    .toEqual([sounds[0].track, pictures[0].track]);

  links[0].send({ sound: sounds[0].stream }, size);
  links[1].send({ picture: pictures[1].stream }, size);
  await delivered();
  expect([offering.arriving("audio"), offering.arriving("video")])
    .toEqual([null, pictures[1].track]);
  expect([answering.arriving("audio"), answering.arriving("video")])
    .toEqual([sounds[0].track, null]);
  expect(connections.all).toHaveLength(2);
});

test("both sides ask the other one for voices without packets during silence", async () => {
  const connections = fakeConnections();
  connectPair(connections.create);
  await delivered();

  const parameters = connections.all.map(({ remoteDescription }) =>
    /^a=fmtp:.*$/m.exec(remoteDescription?.sdp ?? "")?.[0]);

  const withSilenceSuppression = "a=fmtp:111 minptime=10;useinbandfec=1;usedtx=1";
  expect(parameters).toEqual([withSilenceSuppression, withSilenceSuppression]);
});

test("the voice goes before the picture at both sides", async () => {
  const connections = fakeConnections();
  connectPair(connections.create);
  await delivered();

  const priorities = connections.all.map(({ transceivers }) =>
    transceivers.map(({ sender }) => sender.getParameters().encodings));

  const voiceFirst = [[{ priority: "high", networkPriority: "high" }], [{}]];
  expect(priorities).toEqual([voiceFirst, voiceFirst]);
});

test("pictures use VP8 at both sides, whatever else the browser knows", async () => {
  const connections = fakeConnections();
  connectPair(connections.create);
  await delivered();

  const preferred = connections.all.map(({ transceivers }) =>
    transceivers.map(({ codecPreferences }) => codecPreferences?.map(({ mimeType }) => mimeType)));

  const vp8 = ["video/VP8", "video/rtx", "video/ulpfec"];
  expect(preferred).toEqual([[undefined, vp8], [undefined, vp8]]);
});

test.each([
  { problem: "cannot list its codecs", options: {}, listsCodecs: false },
  {
    problem: "has no choice of codecs", options: { codecPreferences: "missing" }, listsCodecs: true,
  },
  {
    problem: "refuses the list of codecs", options: { codecPreferences: "refused" },
    listsCodecs: true,
  },
] as const)("a browser that $problem still connects both sides, with its own codecs", async ({ options, listsCodecs }) => {
  if (!listsCodecs) vi.stubGlobal("RTCRtpSender", {});
  const connections = fakeConnections(options);
  const { states } = connectPair(connections.create);
  await delivered();

  expect(states()).toEqual(["connected", "connected"]);
  expect(connections.all.map(({ transceivers }) => transceivers[1].codecPreferences))
    .toEqual([undefined, undefined]);
});

test("each side sends its picture to the other one at the size it is given, which changes without a new negotiation", async () => {
  const connections = fakeConnections();
  const { links } = connectPair(connections.create);
  await delivered();
  const [{ stream }, { stream: other }] =
    [captured("video", "offering"), captured("video", "answering")];
  const encodingsOfPictures = () => connections.all.map(({ transceivers }) =>
    structuredClone(transceivers[1].sender.getParameters().encodings));

  links.forEach((link) => link.send({ picture: stream }, size));
  links.forEach((link) => link.send({ picture: other }, size));
  await delivered();
  const atFirst = encodingsOfPictures();
  links.forEach((link) => link.send({ picture: other }, smaller));
  await delivered();

  const larger = { scaleResolutionDownBy: 1, maxFramerate: 24, maxBitrate: 800_000 };
  const changed = { scaleResolutionDownBy: 1, maxFramerate: 15, maxBitrate: 60_000 };
  expect(atFirst).toEqual([[larger], [larger]]);
  expect(encodingsOfPictures()).toEqual([[changed], [changed]]);
  expect(connections.all.map(({ transceivers }) => transceivers[1].parametersSet)).toEqual([2, 2]);
  expect(connections.all).toHaveLength(2);
});

test("a way for sound in both directions is agreed on from the start", async () => {
  const connections = fakeConnections();
  connectPair(connections.create);
  await delivered();

  const directions = connections.all.map(({ transceivers }) =>
    transceivers.map(({ direction, receiver }) => [receiver.track.kind, direction]));

  const bothWays = [["audio", "sendrecv"], ["video", "sendrecv"]];
  expect(directions).toEqual([bothWays, bothWays]);
});

test("each side hears the status of the other one and ignores what it cannot read", async () => {
  const connections = fakeConnections();
  const { links, states } = connectPair(connections.create);
  const heard = vi.fn();
  links[1].onStatus(heard);
  await delivered();

  const status = { microphoneOn: true, sendsPicture: true, speaking: true, camerasHidden: false };
  const later = { sendsPicture: false, speaking: false, camerasHidden: true };
  links[0].tell(status);
  const garbled = [
    "garbage", "null", "{}",
    '{"microphoneOn":true,"sendsPicture":"yes","speaking":false,"camerasHidden":false}',
    '{"microphoneOn":true,"sendsPicture":true,"speaking":"no","camerasHidden":false}',
    '{"microphoneOn":true,"sendsPicture":true,"speaking":false}',
    '{"microphoneOn":true,"sendsPicture":true}',
    '{"microphoneOn":"yes","sendsPicture":true,"speaking":false,"camerasHidden":false}',
  ];
  for (const garbage of garbled) {
    connections.all[0].channel.send(`.${garbage}`);
  }
  links[0].tell(later);
  await delivered();

  expect(heard.mock.calls).toEqual([[status], [later]]);
  expect(states()).toEqual(["connected", "connected"]);
});

test("texts go through beside the status, and neither is taken for the other", async () => {
  const connections = fakeConnections();
  const { links, states } = connectPair(connections.create);
  const statuses = vi.fn();
  const texts = vi.fn();
  links[1].onStatus(statuses);
  links[1].onText(texts);
  await delivered();
  const status = {
    microphoneOn: false, sendsPicture: false, speaking: false, camerasHidden: false,
  };
  const later = { sendsPicture: false, speaking: false, camerasHidden: true };

  links[0].tell(status);
  links[0].sendText("hello 👋");
  for (const garbage of ["garbage", "null", "{}", '{"text":5}', '{"text":null}']) {
    connections.all[0].channel.send(`.${garbage}`);
  }
  links[0].sendText(JSON.stringify(status));
  links[0].tell(later);
  await delivered();

  expect(statuses.mock.calls).toEqual([[status], [later]]);
  expect(texts.mock.calls).toEqual([["hello 👋"], [JSON.stringify(status)]]);
  expect(states()).toEqual(["connected", "connected"]);
});

test("a page can answer the first text it hears, because it is connected by then", async () => {
  const connections = fakeConnections();
  const { links, states } = connectPair(connections.create);
  const statesOnHearing: string[] = [];
  links.forEach((link, index) => {
    link.onText(() => statesOnHearing.push(states()[index]));
    link.state.subscribe((state) => {
      if (state === "connected") link.sendText("first");
    });
  });

  await delivered();

  expect(statesOnHearing).toEqual(["connected", "connected"]);
});

test.each([
  { offered: "audio", missing: "pictures" },
  { offered: "video", missing: "sound" },
])("an offer without a way for $missing ends only the attempt", async ({ offered }) => {
  const connections = fakeConnections();
  const offer = connections.create() as unknown as FakeConnection;
  offer.addTransceiver(offered);
  const signals = inbox();
  const link = connectOver(connections.create)("answering", {
    send: () => {}, onSignal: signals.listen,
  });

  signals.deliver(offer.sdp);
  await delivered();

  expect(get(link.state)).toBe("failed");
});

test("a connection that breaks or is closed by one side has failed for the other side", async () => {
  const connections = fakeConnections();
  const broken = connectPair(connections.create);
  const closed = connectPair(connections.create);
  await delivered();

  connections.all[0].fail();
  closed.links[1].close();
  await delivered();

  expect(broken.states()).toEqual(["failed", "failed"]);
  expect(closed.states()[0]).toBe("failed");
  connections.all.forEach(({ connectionState }) => expect(connectionState).toBe("closed"));
});

test("a side that sends more than a short message loses the connection", async () => {
  const connections = fakeConnections();
  const { states } = connectPair(connections.create);
  await delivered();
  const [{ channel }] = connections.all;

  channel.send(".short");
  await delivered();
  expect(states()).toEqual(["connected", "connected"]);

  channel.send(`+${"x".repeat(LONGEST_MESSAGE + 1)}`);
  await delivered();
  expect(states()).toEqual(["failed", "failed"]);
});

test("a record with 500 characters that all have to be escaped fits into one text", async () => {
  const connections = fakeConnections();
  const { links, states } = connectPair(connections.create);
  const texts = vi.fn();
  links[1].onText(texts);
  await delivered();
  const longest = JSON.stringify({
    type: "message", id: crypto.randomUUID(), gameNumber: Number.MAX_SAFE_INTEGER,
    text: "\u0001".repeat(500), readAlong: false,
  });

  links[0].sendText(longest);
  await delivered();

  expect(texts.mock.calls).toEqual([[longest]]);
  expect(states()).toEqual(["connected", "connected"]);
});

test("a signal that cannot be read ends only the attempt", async () => {
  const connect = connectOver(fakeConnections().create);
  const signals = [inbox(), inbox()];
  const send = vi.fn();
  const links = [
    connect("offering", { send, onSignal: signals[0].listen }),
    connect("answering", { send, onSignal: signals[1].listen }),
  ];

  signals.forEach(({ deliver }) => deliver("garbage"));
  await delivered();

  expect(links.map((link) => get(link.state))).toEqual(["failed", "failed"]);
});

test("closed connections that the browser still counts leave room for those of the game", async () => {
  const connections = fakeConnections();
  const connect = connectOver(connections.create);
  const offerOnce = () => connect("offering", { send: () => {}, onSignal: () => {} });

  for (let attempts = 0; attempts < MOST_CONNECTIONS; attempts += 1) {
    offerOnce().close();
  }
  const refused = offerOnce();
  await delivered();

  expect(connections.all).toHaveLength(MOST_CONNECTIONS);
  expect(get(refused.state)).toBe("failed");
});

test("a browser without direct connections fails at once", async () => {
  const refuse = () => {
    throw new ReferenceError("RTCPeerConnection is not defined");
  };

  const { states } = connectPair(refuse);
  await delivered();

  expect(states()[0]).toBe("failed");
});

test.each(["offering", "answering"] as const)(
  "the %s link closes its connection at once, also while it still looks for addresses",
  async (role) => {
    const connections = fakeConnections({ gathersForever: true });
    const signals = inbox();
    const send = vi.fn();
    const connect = connectOver(connections.create);
    const offer = connections.create() as unknown as FakeConnection;
    offer.addTransceiver("audio");
    offer.addTransceiver("video");
    const link = connect(role, { send, onSignal: signals.listen });
    signals.deliver(offer.sdp);
    await delivered();

    link.close();

    expect(connections.all).toHaveLength(2);
    expect(connections.all[1].connectionState).toBe("closed");
  },
);

test("a link closed before it could answer creates no connection", async () => {
  const connections = fakeConnections();
  const signals = inbox();
  const connect = connectOver(connections.create);
  const link = connect("answering", { send: () => {}, onSignal: signals.listen });

  signals.deliver("an offer");
  link.close();
  await delivered();

  expect(connections.all).toEqual([]);
});
