// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { createSigningKey, publicKeyOf } from "./nostrEvent";
import { createRoomSecret } from "./relayRoom";

/** What makes a Room the same Room; only the browser of the Moderator knows the signing key. */
export interface RoomIdentity {
  readonly roomSecret: string;
  readonly signingKey: string;
}

export interface InvitationContent {
  readonly roomSecret: string;
  readonly moderatorKey: string;
}

export type ReadInvitation = { accepted: true; content: InvitationContent } | { accepted: false };

const PREFIX = "#join=";
const CONTENT = /^([A-Za-z0-9_-]{22})\.([0-9a-f]{64})$/;

export function createRoomIdentity(): RoomIdentity {
  return { roomSecret: createRoomSecret(), signingKey: createSigningKey() };
}

export function writeInvitation(identity: RoomIdentity, pageAddress: string): string {
  const url = new URL(pageAddress);
  const moderatorKey = publicKeyOf(identity.signingKey);
  url.hash = `${PREFIX}${identity.roomSecret}.${moderatorKey}`;
  return url.href;
}

/** Returns undefined for an address that is no Invitation at all. */
export function readInvitation(address: string): ReadInvitation | undefined {
  const { hash } = new URL(address);
  if (!hash.startsWith(PREFIX)) {
    return undefined;
  }
  const match = CONTENT.exec(hash.slice(PREFIX.length));
  if (match === null) {
    return { accepted: false };
  }
  const [, roomSecret, moderatorKey] = match;
  return { accepted: true, content: { roomSecret, moderatorKey } };
}
