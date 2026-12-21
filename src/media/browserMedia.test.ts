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

  getVideoTracks() {
    return this.tracks;
  }
}

beforeEach(() => {
  vi.stubGlobal("MediaStream", FakeStream);
});

function pictureOf(name: string) {
  const track = { id: name, kind: "video" } as MediaStreamTrack;
  return { track, picture: new MediaStream([track]) };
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

test("both sides swap their picture on the open connection, however it was opened", async () => {
  const connections = fakeConnections();
  const { links } = connectPair(connections.create);
  await delivered();
  const [offering, answering] = connections.all;
  const pictures = [pictureOf("offering"), pictureOf("answering")];
  expect(links.map((link) => get(link.received).picture?.getVideoTracks()))
    .toEqual(connections.all.map(({ transceivers }) => [transceivers[1].receiver.track]));

  links.forEach((link, index) => link.send({ picture: pictures[index].picture }));
  await delivered();
  expect(offering.arriving("video")).toBe(pictures[1].track);
  expect(answering.arriving("video")).toBe(pictures[0].track);

  links[0].send({});
  await delivered();
  expect(offering.arriving("video")).toBe(pictures[1].track);
  expect(answering.arriving("video")).toBeNull();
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

  links[0].tell({ cameraOn: true, camerasHidden: false });
  const garbled = ["garbage", "null", "{}", '{"cameraOn":"yes","camerasHidden":false}', '{"cameraOn":true}'];
  for (const garbage of garbled) {
    connections.all[0].channel.send(`.${garbage}`);
  }
  links[0].tell({ cameraOn: false, camerasHidden: true });
  await delivered();

  expect(heard.mock.calls).toEqual([
    [{ cameraOn: true, camerasHidden: false }],
    [{ cameraOn: false, camerasHidden: true }],
  ]);
  expect(states()).toEqual(["connected", "connected"]);
});

test("an offer without a way for pictures ends only the attempt", async () => {
  const connections = fakeConnections();
  const offer = connections.create() as unknown as FakeConnection;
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
