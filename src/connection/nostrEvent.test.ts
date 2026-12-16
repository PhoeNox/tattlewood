// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { schnorr } from "@noble/curves/secp256k1.js";
import { describe, expect, test } from "vitest";
import {
  createSigningKey,
  isGenuine,
  publicKeyOf,
  publishMessage,
  readEventMessage,
  sharedSecretOf,
  signedRoomEvent,
  subscribeMessage,
} from "./nostrEvent";

const ROOM_TAG = "room-tag";
const CONTENT = "sealed-content";

function fromHex(hex: string): Uint8Array {
  return Uint8Array.from(hex.match(/../g)!, (byte) => parseInt(byte, 16));
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

describe("signedRoomEvent", () => {
  test("is an ephemeral event of the signer, tagged with the room", async () => {
    const signingKey = createSigningKey();
    const event = await signedRoomEvent(signingKey, ROOM_TAG, CONTENT);
    expect(event.kind).toBeGreaterThanOrEqual(20000);
    expect(event.kind).toBeLessThan(30000);
    expect(event).toMatchObject({
      pubkey: publicKeyOf(signingKey),
      tags: [["t", ROOM_TAG]],
      content: CONTENT,
    });
  });

  test("has the NIP-01 id and a valid signature over it", async () => {
    const event = await signedRoomEvent(createSigningKey(), ROOM_TAG, CONTENT);
    const { pubkey, created_at, kind, tags, content } = event;
    const serialized = JSON.stringify([0, pubkey, created_at, kind, tags, content]);
    expect(event.id).toBe(await sha256Hex(serialized));
    expect(schnorr.verify(fromHex(event.sig), fromHex(event.id), fromHex(pubkey))).toBe(true);
    await expect(isGenuine(event)).resolves.toBe(true);
  });
});

describe("isGenuine", () => {
  test("rejects an event with changed content, even with a matching id", async () => {
    const event = await signedRoomEvent(createSigningKey(), ROOM_TAG, CONTENT);
    const other = await signedRoomEvent(createSigningKey(), ROOM_TAG, "other");
    await expect(isGenuine({ ...event, content: "other" })).resolves.toBe(false);
    await expect(isGenuine({ ...other, sig: event.sig })).resolves.toBe(false);
  });

  test("rejects an event that claims another signer", async () => {
    const event = await signedRoomEvent(createSigningKey(), ROOM_TAG, CONTENT);
    const pubkey = publicKeyOf(createSigningKey());
    const { created_at, kind, tags, content } = event;
    const id = await sha256Hex(JSON.stringify([0, pubkey, created_at, kind, tags, content]));
    await expect(isGenuine({ ...event, pubkey, id })).resolves.toBe(false);
  });

  test("rejects a signature that is not one", async () => {
    const event = await signedRoomEvent(createSigningKey(), ROOM_TAG, CONTENT);
    await expect(isGenuine({ ...event, sig: "no hex" })).resolves.toBe(false);
  });
});

test("two keys share a secret that a third one does not get", () => {
  const [anna, ben, clara] = [createSigningKey(), createSigningKey(), createSigningKey()];
  const secret = sharedSecretOf(anna, publicKeyOf(ben));
  expect(sharedSecretOf(ben, publicKeyOf(anna))).toBe(secret);
  expect(sharedSecretOf(clara, publicKeyOf(anna))).not.toBe(secret);
  expect(sharedSecretOf(clara, publicKeyOf(ben))).not.toBe(secret);
});

describe("relay messages", () => {
  test("publish an event that the receiver reads again", async () => {
    const event = await signedRoomEvent(createSigningKey(), ROOM_TAG, CONTENT);
    expect(JSON.parse(publishMessage(event))).toEqual(["EVENT", event]);
    expect(readEventMessage(JSON.stringify(["EVENT", "sub", event]))).toEqual(event);
  });

  test("subscribe to the events of the room", () => {
    const message: unknown = JSON.parse(subscribeMessage("sub", ROOM_TAG));
    expect(message).toEqual(["REQ", "sub", { kinds: [25050], "#t": [ROOM_TAG] }]);
  });

  test.each([
    "not json",
    "{}",
    JSON.stringify(["EOSE", "sub"]),
    JSON.stringify(["OK", "id", true, ""]),
    JSON.stringify(["EVENT", "sub", null]),
    JSON.stringify(["EVENT", "sub", { id: "id", tags: [], content: CONTENT }]),
  ])("without an event are read as none: %j", (text) => {
    expect(readEventMessage(text)).toBeUndefined();
  });
});
