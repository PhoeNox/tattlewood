// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { createRoomIdentity, readInvitation, writeInvitation } from "./invitation";
import { publicKeyOf } from "./nostrEvent";

test("an Invitation carries secret and public key only where browsers keep them to themselves", () => {
  const identity = createRoomIdentity();
  const moderatorKey = publicKeyOf(identity.signingKey);

  const invitation = writeInvitation(identity, "https://example.org/table/?lang=de#old");

  const url = new URL(invitation);
  expect(`${url.origin}${url.pathname}${url.search}`).toBe("https://example.org/table/?lang=de");
  expect(url.hash).toContain(identity.roomSecret);
  expect(url.hash).toContain(moderatorKey);
  expect(invitation).not.toContain(identity.signingKey);
  expect(readInvitation(invitation)).toEqual({
    accepted: true,
    content: { roomSecret: identity.roomSecret, moderatorKey },
  });
});

test("every Room has an Invitation of its own", () => {
  const first = createRoomIdentity();
  const second = createRoomIdentity();
  expect(second.roomSecret).not.toBe(first.roomSecret);
  expect(second.signingKey).not.toBe(first.signingKey);
});

test("a damaged Invitation is told apart from a plain address", () => {
  const invitation = writeInvitation(createRoomIdentity(), "https://example.org/");
  expect(readInvitation(invitation.slice(0, -1))).toEqual({ accepted: false });
  expect(readInvitation("https://example.org/#join=")).toEqual({ accepted: false });
  expect(readInvitation("https://example.org/")).toBeUndefined();
  expect(readInvitation("https://example.org/#other")).toBeUndefined();
});
