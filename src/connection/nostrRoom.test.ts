// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakeConnections } from "./fakeConnection.fixtures";
import { fakeRelays } from "./fakeRelays.fixtures";
import { createRoomIdentity, readInvitation, type RoomIdentity, writeInvitation } from "./invitation";
import { createSigningKey, publicKeyOf, type NostrEvent } from "./nostrEvent";
import { ANSWER_LIMIT_MS, hostRoom, joinRoom, OFFER_LIMIT_MS, REPEAT_MS } from "./nostrRoom";
import { openRelayRoom } from "./relayRoom";
import { ConnectionFailed, type PeerLink } from "./room";

const PAGE = "https://tattlewood.example/";
const ONE = "wss://one.example";
const TWO = "wss://two.example";
const realSetTimeout = globalThis.setTimeout;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
});

afterEach(() => {
  vi.useRealTimers();
});

async function idle(): Promise<void> {
  for (let turn = 0; turn < 40; turn += 1) {
    await new Promise((resolve) => realSetTimeout(resolve, 0));
  }
}

async function pass(milliseconds: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(milliseconds);
  await idle();
}

function fakeWorld(options?: { blocked: boolean }) {
  const relays = fakeRelays();
  const connections = fakeConnections(options);
  const network = {
    openSocket: relays.openSocket,
    relayUrls: [ONE, TWO],
    createConnection: connections.create,
  };
  const host = (identity: RoomIdentity) => {
    const room = hostRoom(identity, PAGE, network);
    const links: PeerLink[] = [];
    room.onArrival((link) => links.push(link));
    return { room, links };
  };
  const join = ({ invitation: link }: { invitation: string }) => {
    const invitation = readInvitation(link);
    if (!invitation?.accepted) {
      throw new Error("the Invitation cannot be read");
    }
    return joinRoom(invitation.content, network);
  };
  return { relays, connections, host, join };
}

function outcomeOf(connecting: Promise<PeerLink>) {
  const outcome: { link?: PeerLink; error?: unknown } = {};
  connecting.then(
    (link) => (outcome.link = link),
    (error: unknown) => (outcome.error = error),
  );
  return outcome;
}

test("several Players connect at the same time with one Invitation, each over their own link", async () => {
  const { host, join } = fakeWorld();
  const { room, links } = host(createRoomIdentity());

  const players = [join(room), join(room), join(room)];
  const playerLinks = await Promise.all(players.map((player) => player.connect()));
  await idle();
  expect(links).toHaveLength(3);

  const received: string[][] = [[], [], []];
  links.forEach((link, index) => link.onMessage((text) => received[index].push(text)));
  playerLinks.forEach((link, index) => link.send(`Player ${index}`));
  await idle();
  expect(received.flat().sort()).toEqual(["Player 0", "Player 1", "Player 2"]);
  expect(received.every((texts) => texts.length === 1)).toBe(true);
});

test("the relays see neither the secret nor any session description", async () => {
  const { relays, host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const { room } = host(identity);
  await join(room).connect();

  const seen = JSON.stringify(relays.published);
  expect(relays.published.length).toBeGreaterThanOrEqual(3);
  expect(seen).not.toContain(identity.roomSecret);
  expect(seen).not.toContain("sdp");
});

test("others with the Invitation cannot read the addresses in offer and answer", async () => {
  const { relays, connections, host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const { room } = host(identity);
  await join(room).connect();

  const eavesdropper = await openRelayRoom(identity.roomSecret);
  const signals = await Promise.all(
    relays.published.map(({ event }) => eavesdropper.open(event.content, event.pubkey)),
  );
  expect(signals.join()).toContain('"type":"answer"');
  connections.all.forEach(({ sdp }) => expect(signals.join()).not.toContain(sdp));
});

test("a Player ignores the offer of someone who knows the secret but is not the Moderator", async () => {
  const { relays, host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const impostor = host({ ...identity, signingKey: createSigningKey() });
  const invitation = writeInvitation(identity, PAGE);
  const outcome = outcomeOf(join({ invitation }).connect());
  await idle();
  const senders = new Set(relays.published.map(({ event }) => event.pubkey));
  expect(senders.size).toBe(2);
  expect(outcome).toEqual({});

  const moderator = host(identity);
  await pass(REPEAT_MS);

  expect(outcome.link).toBeDefined();
  expect(moderator.links).toHaveLength(1);
  expect(impostor.links).toHaveLength(0);
});

test("a Player keeps knocking until the Moderator is there", async () => {
  const { host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const { room } = host(identity);
  room.close();
  const outcome = outcomeOf(join(room).connect());
  await idle();
  expect(outcome).toEqual({});

  const { links } = host(identity);
  await pass(REPEAT_MS);

  expect(outcome.link).toBeDefined();
  expect(links).toHaveLength(1);
});

test.each(["offer", "answer"])("an %s that got lost is sent again", async (lost) => {
  const { relays, host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const { room, links } = host(identity);
  const isOffer = (event: NostrEvent) => event.pubkey === publicKeyOf(identity.signingKey);
  relays.loses = (event) => {
    const offerSent = relays.published.some((publication) => isOffer(publication.event));
    return lost === "offer" ? isOffer(event) : offerSent && !isOffer(event);
  };
  const outcome = outcomeOf(join(room).connect());
  await idle();
  expect(outcome).toEqual({});

  relays.loses = () => false;
  await pass(REPEAT_MS);

  expect(outcome.link).toBeDefined();
  expect(links).toHaveLength(1);
});

test("an attempt ends when the Moderator does not answer, and the next one can succeed", async () => {
  const { relays, host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const { room } = host(identity);
  room.close();
  const player = join(room);
  const first = outcomeOf(player.connect());
  await idle();

  await pass(OFFER_LIMIT_MS);
  expect(first.error).toBeInstanceOf(ConnectionFailed);
  expect(relays.connections()).toEqual([]);

  host(identity);
  const second = outcomeOf(player.connect());
  await idle();
  expect(second.link).toBeDefined();
});

test("an attempt ends when the direct connection stays blocked", async () => {
  const { connections, host, join } = fakeWorld({ blocked: true });
  const { room, links } = host(createRoomIdentity());
  const outcome = outcomeOf(join(room).connect());
  await idle();

  await pass(ANSWER_LIMIT_MS);

  expect(outcome.error).toBeInstanceOf(ConnectionFailed);
  expect(connections.all[1].connectionState).toBe("closed");
  expect(links).toEqual([]);
});

test("closing ends the attempt of a Player at once", async () => {
  const { relays, host, join } = fakeWorld({ blocked: true });
  const { room } = host(createRoomIdentity());
  const player = join(room);
  const outcome = outcomeOf(player.connect());
  await idle();

  player.close();
  room.close();
  await idle();

  expect(outcome.error).toBeInstanceOf(ConnectionFailed);
  expect(relays.connections()).toEqual([]);
});

test("a closed Room answers nobody but keeps the links that are open", async () => {
  const { host, join } = fakeWorld();
  const { room, links } = host(createRoomIdentity());
  const link = await join(room).connect();
  await idle();

  room.close();
  const late = outcomeOf(join(room).connect());
  await pass(REPEAT_MS);

  expect(late).toEqual({});
  const received: string[] = [];
  links[0].onMessage((text) => received.push(text));
  link.send("still here");
  await idle();
  expect(received).toEqual(["still here"]);
});
