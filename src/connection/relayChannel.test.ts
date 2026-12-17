// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakeRelays, type FakeRelays } from "./fakeRelays.fixtures";
import { createSigningKey, publicKeyOf, signedRoomEvent } from "./nostrEvent";
import {
  openRelayChannel, RELAY_KEEPALIVE_MS, RELAY_RETRY_MS, RESEND_LIMIT_MS,
} from "./relayChannel";
import { createRoomSecret } from "./relayRoom";

const ONE = "wss://one.example";
const TWO = "wss://two.example";
const roomSecret = createRoomSecret();
const realSetTimeout = globalThis.setTimeout;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function idle(): Promise<void> {
  for (let turn = 0; turn < 20; turn += 1) {
    await new Promise((resolve) => realSetTimeout(resolve, 0));
  }
}

async function openMember(relays: FakeRelays, secret = roomSecret) {
  const signingKey = createSigningKey();
  const received: { sender: string; text: string }[] = [];
  const network = { openSocket: relays.openSocket, relayUrls: [ONE, TWO] };
  const channel = await openRelayChannel(network, secret, signingKey, (sender, text) =>
    received.push({ sender, text }),
  );
  await idle();
  return { key: publicKeyOf(signingKey), received, channel };
}

test("a message reaches the Room once through all relays, encrypted and with its sender", async () => {
  const relays = fakeRelays();
  const sender = await openMember(relays);
  const receiver = await openMember(relays);
  const stranger = await openMember(relays, createRoomSecret());

  await sender.channel.publish("hello");
  await idle();

  expect(receiver.received).toEqual([{ sender: sender.key, text: "hello" }]);
  expect(stranger.received).toEqual([]);
  expect(relays.published.map(({ url }) => url)).toEqual([ONE, TWO]);
  expect(JSON.stringify(relays.published)).not.toContain("hello");
  expect(JSON.stringify(relays.published)).not.toContain(roomSecret);
});

test("one working relay is enough", async () => {
  const relays = fakeRelays();
  relays.goDown(ONE);
  const sender = await openMember(relays);
  const receiver = await openMember(relays);

  await sender.channel.publish("hello");
  await idle();

  expect(receiver.received).toHaveLength(1);
});

test("a message whose signature does not fit its sender is ignored", async () => {
  const relays = fakeRelays();
  const sender = await openMember(relays);
  const receiver = await openMember(relays);
  await sender.channel.publish("hello");
  await idle();
  const [{ event }] = relays.published;
  const imitation = await signedRoomEvent(createSigningKey(), event.tags[0][1], event.content);

  relays.passOn(ONE, { ...imitation, pubkey: sender.key });
  await idle();

  expect(receiver.received).toHaveLength(1);
});

test("a relay that comes back is used again and gets the latest message", async () => {
  const relays = fakeRelays();
  const sender = await openMember(relays);
  relays.goDown(TWO);
  await idle();
  await sender.channel.publish("hello");
  relays.comeUp(TWO);

  await vi.advanceTimersByTimeAsync(RELAY_RETRY_MS);
  await idle();

  expect(relays.connections()).toEqual([ONE, TWO]);
  const [first, second] = relays.published;
  expect(second).toEqual({ url: TWO, event: first.event });
});

function laterByWallClock(milliseconds: number) {
  const now = Date.now();
  vi.spyOn(Date, "now").mockReturnValue(now + milliseconds);
}

test("a message too old for the relays is not sent again, even after the device slept", async () => {
  const relays = fakeRelays();
  const sender = await openMember(relays);
  await sender.channel.publish("hello");
  relays.goDown(TWO);
  laterByWallClock(RESEND_LIMIT_MS);
  relays.comeUp(TWO);

  await vi.advanceTimersByTimeAsync(RELAY_RETRY_MS);
  await idle();

  expect(relays.connections()).toEqual([ONE, TWO]);
  expect(relays.published.map(({ url }) => url)).toEqual([ONE, TWO]);
});

test("a refusal counts until the relay reconnects with no recent message to send", async () => {
  const relays = fakeRelays();
  relays.goDown(TWO);
  const sender = await openMember(relays);
  relays.refuse(ONE);
  await sender.channel.publish("hello");
  await idle();
  expect(sender.channel.reaches()).toBe(false);

  relays.goDown(ONE);
  relays.comeUp(ONE);
  await vi.advanceTimersByTimeAsync(RELAY_RETRY_MS);
  await idle();
  expect(relays.connections()).toEqual([ONE]);
  expect(sender.channel.reaches()).toBe(false);

  relays.goDown(ONE);
  relays.comeUp(ONE);
  laterByWallClock(RESEND_LIMIT_MS);
  await vi.advanceTimersByTimeAsync(RELAY_RETRY_MS);
  await idle();
  expect(sender.channel.reaches()).toBe(true);
});

test("a relay that stops answering is replaced by a new connection", async () => {
  const relays = fakeRelays();
  const opened: string[] = [];
  const openSocket: FakeRelays["openSocket"] = (url, events) => {
    opened.push(url);
    return relays.openSocket(url, events);
  };
  await openMember({ ...relays, openSocket });
  await vi.advanceTimersByTimeAsync(RELAY_KEEPALIVE_MS);
  expect(opened).toEqual([ONE, TWO]);

  relays.goSilent(TWO);
  await vi.advanceTimersByTimeAsync(2 * RELAY_KEEPALIVE_MS + RELAY_RETRY_MS);

  expect(opened).toEqual([ONE, TWO, TWO]);
});

test("a relay that has just connected gets time to answer", async () => {
  const relays = fakeRelays();
  relays.goDown(TWO);
  await openMember(relays);
  relays.comeUp(TWO);
  relays.goSilent(TWO);

  await vi.advanceTimersByTimeAsync(RELAY_KEEPALIVE_MS);
  expect(relays.connections()).toEqual([ONE, TWO]);

  await vi.advanceTimersByTimeAsync(RELAY_KEEPALIVE_MS);
  expect(relays.connections()).toEqual([ONE]);
});

test("messages from before the connection are ignored", async () => {
  const relays = fakeRelays();
  const sender = await openMember(relays);
  await sender.channel.publish("old");
  relays.stored.push(relays.published[0].event);

  const receiver = await openMember(relays);
  await vi.advanceTimersByTimeAsync(RELAY_KEEPALIVE_MS);
  await sender.channel.publish("new");
  await idle();

  expect(receiver.received.map(({ text }) => text)).toEqual(["new"]);
});

test("a closed channel leaves every relay for good", async () => {
  const relays = fakeRelays();
  const sender = await openMember(relays);
  const member = await openMember(relays);
  await sender.channel.publish("hello");
  member.channel.close();
  sender.channel.close();
  await idle();

  await vi.advanceTimersByTimeAsync(RELAY_RETRY_MS + RELAY_KEEPALIVE_MS);
  await idle();

  expect(relays.connections()).toEqual([]);
  expect(member.received).toEqual([]);
});
