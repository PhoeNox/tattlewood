// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { writable } from "../session/readable";
import { fakeConnections } from "./fakeConnection.fixtures";
import { fakeRelays } from "./fakeRelays.fixtures";
import { watchForIdle } from "./idle.fixtures";
import {
  createRoomIdentity, readInvitation, type RoomIdentity, writeInvitation,
} from "./invitation";
import { createSigningKey, publicKeyOf, type NostrEvent } from "./nostrEvent";
import {
  ANSWER_LIMIT_MS, hostRoom, joinRoom, OFFER_LIMIT_MS, PROBLEM_CHECK_MS, REPEAT_MS,
} from "./nostrRoom";
import { RELAY_RETRY_MS } from "./relayChannel";
import { openRelayRoom } from "./relayRoom";
import { ConnectionFailed, type PeerLink, type RoomProblem } from "./room";
import type { TurnRelay } from "./turnRelay";

const PAGE = "https://tattlewood.example/";
const ONE = "wss://one.example";
const TWO = "wss://two.example";

let idle: () => Promise<void>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  idle = watchForIdle();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** What is under way ends first, such as a Player joining the relays, or it would miss a repeat. */
async function pass(milliseconds: number): Promise<void> {
  await idle();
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
  /** Waits for the Moderator to join the relays: a knock before that is lost until its repeat. */
  const host = async (
    identity: RoomIdentity, turnRelaySetting = writable<TurnRelay | undefined>(undefined),
  ) => {
    const room = hostRoom(identity, PAGE, turnRelaySetting, network);
    const links: PeerLink[] = [];
    room.onArrival((link) => links.push(link));
    await idle();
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
  const { room, links } = await host(createRoomIdentity());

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
  const { room } = await host(identity);
  await join(room).connect();

  const seen = JSON.stringify(relays.published);
  expect(relays.published.length).toBeGreaterThanOrEqual(3);
  expect(seen).not.toContain(identity.roomSecret);
  expect(seen).not.toContain("sdp of connection");
});

test("others with the Invitation cannot read the addresses in offer and answer", async () => {
  const { relays, connections, host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const { room } = await host(identity);
  await join(room).connect();

  const eavesdropper = await openRelayRoom(identity.roomSecret);
  const signals = await Promise.all(
    relays.published.map(({ event }) => eavesdropper.open(event.content, event.pubkey)),
  );
  expect(signals.join()).toContain('"type":"answer"');
  connections.all.forEach(({ sdp }) => expect(signals.join()).not.toContain(sdp));
});

test("the TURN relay of the Moderator reaches the Player sealed, and the one set last counts", async () => {
  const { relays, connections, host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const setting = writable<TurnRelay | undefined>(undefined);
  const { room } = await host(identity, setting);
  await join(room).connect();
  const turnRelay = { url: "turn:turn.example:3478", username: "table", credential: "hidden-word" };
  setting.set(turnRelay);

  await join(room).connect();

  const [, ...forPlayers] = connections.all;
  expect(forPlayers.map((connection) => connection.turnRelay)).toEqual([
    undefined, undefined, turnRelay, turnRelay,
  ]);
  expect(room.invitation).not.toContain("turn.example");
  expect(JSON.stringify(relays.published)).not.toContain("turn.example");
  expect(JSON.stringify(relays.published)).not.toContain("hidden-word");
});

test("a Player ignores the offer of someone who knows the secret but is not the Moderator", async () => {
  const { relays, host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const impostor = await host({ ...identity, signingKey: createSigningKey() });
  const invitation = writeInvitation(identity, PAGE);
  const outcome = outcomeOf(join({ invitation }).connect());
  await idle();
  const senders = new Set(relays.published.map(({ event }) => event.pubkey));
  expect(senders.size).toBe(2);
  expect(outcome).toEqual({});

  const moderator = await host(identity);
  await pass(REPEAT_MS);

  expect(outcome.link).toBeDefined();
  expect(moderator.links).toHaveLength(1);
  expect(impostor.links).toHaveLength(0);
});

test("a Player keeps knocking until the Moderator is there", async () => {
  const { host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const { room } = await host(identity);
  room.close();
  const outcome = outcomeOf(join(room).connect());
  await idle();
  expect(outcome).toEqual({});

  const { links } = await host(identity);
  await pass(REPEAT_MS);

  expect(outcome.link).toBeDefined();
  expect(links).toHaveLength(1);
});

test.each(["offer", "answer"])("an %s that got lost is sent again", async (lost) => {
  const { relays, host, join } = fakeWorld();
  const identity = createRoomIdentity();
  const { room, links } = await host(identity);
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
  const { room } = await host(identity);
  room.close();
  const player = join(room);
  const first = outcomeOf(player.connect());
  await idle();

  await pass(OFFER_LIMIT_MS);
  expect(first.error).toEqual(new ConnectionFailed("moderatorSilent"));
  expect(relays.connections()).toEqual([]);

  await host(identity);
  const second = outcomeOf(player.connect());
  await idle();
  expect(second.link).toBeDefined();
});

test("an attempt ends when the direct connection stays blocked", async () => {
  const { connections, host, join } = fakeWorld({ blocked: true });
  const { room, links } = await host(createRoomIdentity());
  const outcome = outcomeOf(join(room).connect());
  await idle();

  await pass(ANSWER_LIMIT_MS);

  expect(outcome.error).toEqual(new ConnectionFailed("directConnectionFailed"));
  expect(connections.all.at(-1)?.connectionState).toBe("closed");
  expect(links).toEqual([]);
});

test("an attempt ends with the relays as the cause when none can be reached or all refuse", async () => {
  const { relays, host, join } = fakeWorld();
  const { room } = await host(createRoomIdentity());
  relays.goDown(ONE);
  relays.refuse(TWO);
  const outcome = outcomeOf(join(room).connect());
  await idle();

  await pass(OFFER_LIMIT_MS);

  expect(outcome.error).toEqual(new ConnectionFailed("relaysUnreachable"));
});

test("the Moderator learns while no relay can be reached", async () => {
  const { relays, host } = fakeWorld();
  relays.goDown(ONE);
  relays.goDown(TWO);
  const { room } = await host(createRoomIdentity());
  const problems: (readonly RoomProblem[])[] = [];
  room.onProblems((current) => problems.push(current));

  await pass(PROBLEM_CHECK_MS);
  expect(problems).toEqual([[], ["relaysUnreachable"]]);

  relays.comeUp(TWO);
  await pass(RELAY_RETRY_MS);
  await pass(PROBLEM_CHECK_MS);
  expect(problems.at(-1)).toEqual([]);
});

test("the Moderator learns when the browser refuses their TURN relay, until it is changed", async () => {
  const { relays } = fakeWorld();
  const refused = { url: "turn:refused.example", username: "table", credential: "hidden-word" };
  const network = {
    openSocket: relays.openSocket,
    relayUrls: [ONE],
    createConnection: (turnRelay?: TurnRelay): RTCPeerConnection => {
      if (turnRelay === refused) {
        throw new SyntaxError("Invalid URL");
      }
      return fakeConnections().create(turnRelay);
    },
  };
  const setting = writable<TurnRelay | undefined>(refused);
  const room = hostRoom(createRoomIdentity(), PAGE, setting, network);
  const problems: (readonly RoomProblem[])[] = [];
  room.onProblems((current) => problems.push(current));
  expect(problems).toEqual([["turnRelayRefused"]]);

  setting.set(undefined);
  await pass(PROBLEM_CHECK_MS);

  expect(problems).toEqual([["turnRelayRefused"], []]);
});

test("the Moderator learns at once when the browser cannot open direct connections", () => {
  const { relays } = fakeWorld();
  const network = {
    openSocket: relays.openSocket,
    relayUrls: [ONE],
    createConnection: (): RTCPeerConnection => {
      throw new ReferenceError("RTCPeerConnection is not defined");
    },
  };
  const setting = writable(undefined);
  const room = hostRoom(createRoomIdentity(), PAGE, setting, network);
  const problems: (readonly RoomProblem[])[] = [];

  room.onProblems((current) => problems.push(current));

  expect(problems).toEqual([["noDirectConnections"]]);
});

test("closing ends the attempt of a Player at once", async () => {
  const { relays, host, join } = fakeWorld({ blocked: true });
  const { room } = await host(createRoomIdentity());
  const player = join(room);
  const outcome = outcomeOf(player.connect());
  await idle();

  player.close();
  room.close();
  await idle();

  expect(outcome.error).toBeInstanceOf(ConnectionFailed);
  expect(relays.connections()).toEqual([]);
});

test("a Room closed while the Moderator still joins the relays leaves them", async () => {
  const { relays, connections } = fakeWorld();
  const network = {
    openSocket: relays.openSocket,
    relayUrls: [ONE],
    createConnection: connections.create,
  };
  const setting = writable(undefined);
  const room = hostRoom(createRoomIdentity(), PAGE, setting, network);

  room.close();
  await idle();

  expect(relays.connections()).toEqual([]);
});

test("a closed Room answers nobody but keeps the links that are open", async () => {
  const { host, join } = fakeWorld();
  const { room, links } = await host(createRoomIdentity());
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
