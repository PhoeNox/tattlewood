// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { schnorr, secp256k1 } from "@noble/curves/secp256k1.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { isRecord, parseJson } from "../json";

export interface NostrEvent {
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
  sig: string;
}

// Relays store events of the kinds 20000 to 29999 for a few minutes at most.
export const ROOM_EVENT_KIND = 25050;

const ROOM_TAG_NAME = "t";
const MS_PER_SECOND = 1000;

export function createSigningKey(): string {
  const key = schnorr.utils.randomSecretKey();
  return bytesToHex(key);
}

export function publicKeyOf(signingKey: string): string {
  const key = hexToBytes(signingKey);
  const publicKey = schnorr.getPublicKey(key);
  return bytesToHex(publicKey);
}

/** The same for both sides and unknown to everyone else. */
export function sharedSecretOf(signingKey: string, otherPublicKey: string): string {
  const key = hexToBytes(signingKey);
  // Nostr leaves out the sign of a public key; the x coordinate is the same for either one.
  const otherKey = hexToBytes(`02${otherPublicKey}`);
  const sharedPoint = secp256k1.getSharedSecret(key, otherKey);
  const xCoordinate = sharedPoint.slice(1);
  return bytesToHex(xCoordinate);
}

export async function signedRoomEvent(
  signingKey: string, roomTag: string, content: string,
): Promise<NostrEvent> {
  const unsigned = {
    pubkey: publicKeyOf(signingKey),
    created_at: Math.floor(Date.now() / MS_PER_SECOND),
    kind: ROOM_EVENT_KIND,
    tags: [[ROOM_TAG_NAME, roomTag]],
    content,
  };
  const digest = await digestOf(unsigned);
  const key = hexToBytes(signingKey);
  const signature = schnorr.sign(digest, key);
  return { ...unsigned, id: bytesToHex(digest), sig: bytesToHex(signature) };
}

/** Relays are not trusted to check this themselves. */
export async function isGenuine(event: Readonly<NostrEvent>): Promise<boolean> {
  const digest = await digestOf(event);
  if (bytesToHex(digest) !== event.id) {
    return false;
  }
  try {
    const signature = hexToBytes(event.sig);
    const publicKey = hexToBytes(event.pubkey);
    return schnorr.verify(signature, digest, publicKey);
  } catch {
    return false;
  }
}

export function publishMessage(event: Readonly<NostrEvent>): string {
  return JSON.stringify(["EVENT", event]);
}

export function subscribeMessage(subscriptionId: string, roomTag: string): string {
  const filter = { kinds: [ROOM_EVENT_KIND], [`#${ROOM_TAG_NAME}`]: [roomTag] };
  return JSON.stringify(["REQ", subscriptionId, filter]);
}

export function readEventMessage(text: string): NostrEvent | undefined {
  const message = parseJson(text);
  if (!Array.isArray(message) || message[0] !== "EVENT") {
    return undefined;
  }
  const event: unknown = message[2];
  return isNostrEvent(event) ? event : undefined;
}

/** From here on a relay sends new events instead of stored ones. */
export function isEndOfStoredEvents(text: string): boolean {
  const message = parseJson(text);
  return Array.isArray(message) && message[0] === "EOSE";
}

/** Whether a relay took a published event, as it answers each one; undefined for other messages. */
export function acceptanceIn(text: string): boolean | undefined {
  const message = parseJson(text);
  if (!Array.isArray(message) || message[0] !== "OK" || typeof message[2] !== "boolean") {
    return undefined;
  }
  return message[2];
}

function isNostrEvent(value: unknown): value is NostrEvent {
  return (
    isRecord(value)
    && typeof value.id === "string"
    && typeof value.pubkey === "string"
    && typeof value.created_at === "number"
    && typeof value.kind === "number"
    && Array.isArray(value.tags)
    && typeof value.content === "string"
    && typeof value.sig === "string"
  );
}

async function digestOf(event: Readonly<Omit<NostrEvent, "id" | "sig">>): Promise<Uint8Array> {
  const { pubkey, created_at, kind, tags, content } = event;
  const serialized = JSON.stringify([0, pubkey, created_at, kind, tags, content]);
  const bytes = new TextEncoder().encode(serialized);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return new Uint8Array(digest);
}
