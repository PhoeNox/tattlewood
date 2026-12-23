// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { writable } from "../session/readable";
import { everythingDelivered, fakeClock } from "../session/sessions.fixtures";
import type { GameFacts } from "./gameFacts";
import { inMemoryMedia } from "./inMemoryMedia.fixtures";
import { openMediaMesh, type MeshTransport } from "./mesh";
import type { Roster } from "./presence";

/** The mesh of the Moderator and that of a Player, who find each other. */
function moderatorAndPlayer() {
  const roster = writable<Roster>({ presences: [{ id: "moderator" }, { id: "anna", seat: "s1" }] });
  const listeners = new Map<string, (from: string, signal: string) => void>();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const [moderator, anna] = ["moderator", "anna"].map((self) => {
    const transport: MeshTransport = {
      roster,
      sendSignal: (to, signal) => queueMicrotask(() => listeners.get(to)?.(self, signal)),
      onSignal: (listener) => listeners.set(self, listener),
    };
    const adapters = media.adaptersOf(self);
    return openMediaMesh(self, transport, adapters, clock);
  });
  return { moderator, anna };
}

test("a game that is told again unchanged counts anew against what the Moderator told directly since", async () => {
  const { moderator, anna } = moderatorAndPlayer();
  const night: GameFacts = { camerasHidden: true, seatCount: 1, ownSeat: "s1" };
  const day: GameFacts = { camerasHidden: false, seatCount: 1 };
  anna.followGame(night);
  moderator.followGame(day);
  await everythingDelivered();
  expect(get(anna.camerasHidden)).toBe(false);

  anna.followGame(night);

  expect(get(anna.camerasHidden)).toBe(true);
});
