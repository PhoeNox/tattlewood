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
import { ATTEMPT_LIMIT_MS, RETRY_PAUSE_MS, type LinkMedia } from "./steadyLink";

/**
 * The mesh of the Moderator and that of a Player, who find each other. The Player offers, because
 * of the ids, and the Moderator answers.
 */
function moderatorAndPlayer({ losesSignals = false } = {}) {
  const roster = writable<Roster>({ presences: [{ id: "moderator" }, { id: "anna", seat: "s1" }] });
  const listeners = new Map<string, (from: string, signal: string) => void>();
  const media = inMemoryMedia();
  const clock = fakeClock();
  let areSignalsLost = losesSignals;
  const deliver = (from: string, to: string, signal: string) => {
    if (!areSignalsLost) queueMicrotask(() => listeners.get(to)?.(from, signal));
  };
  const [moderator, anna] = ["moderator", "anna"].map((self) => {
    const transport: MeshTransport = {
      roster,
      sendSignal: (to, signal) => deliver(self, to, signal),
      onSignal: (listener) => listeners.set(self, listener),
    };
    const adapters = media.adaptersOf(self);
    return openMediaMesh(self, transport, adapters, clock);
  });
  const letSignalsThrough = () => {
    areSignalsLost = false;
  };
  return { moderator, anna, clock, letSignalsThrough };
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

test("whoever waits in vain for a first offer counts the connection as failed, and a later one starts the first attempt", async () => {
  const { moderator, clock, letSignalsThrough } = moderatorAndPlayer({ losesSignals: true });
  const states: Pick<LinkMedia, "connection" | "isRetry">[] = [];
  moderator.others.subscribe(([{ connection, isRetry }]) => states.push({ connection, isRetry }));
  clock.advance(ATTEMPT_LIMIT_MS - 1);
  expect(states.at(-1)).toEqual({ connection: "connecting" });

  clock.advance(1);

  expect(states.at(-1)).toEqual({ connection: "failed" });

  const statesBefore = states.length;
  letSignalsThrough();
  clock.advance(RETRY_PAUSE_MS);
  await everythingDelivered();

  const since = states.slice(statesBefore);
  expect(since[0]).toEqual({ connection: "connecting" });
  expect(since.filter(({ isRetry }) => isRetry)).toEqual([]);
  expect(since.at(-1)).toEqual({ connection: "connected" });
});
