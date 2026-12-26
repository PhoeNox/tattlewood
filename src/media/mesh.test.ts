// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test, vi } from "vitest";
import { everythingDelivered, fakeClock } from "../shared/fakeClock.fixtures";
import { writable } from "../shared/readable";
import { inMemoryMedia } from "./inMemoryMedia.fixtures";
import { openMediaMesh, type MeshTransport } from "./mesh";
import type { Presence, Roster } from "./presence";
import { ATTEMPT_LIMIT_MS, RETRY_PAUSE_MS, type LinkMedia } from "./steadyLink";

/** The meshes of these Presences, which find each other through their signals. */
function meshesOf(presences: readonly Presence[], { loseSignals = false } = {}) {
  const roster = writable<Roster>({ presences });
  const listeners = new Map<string, (from: string, signal: string) => void>();
  const media = inMemoryMedia();
  const clock = fakeClock();
  let areSignalsLost = loseSignals;
  const deliver = (from: string, to: string, signal: string) => {
    if (!areSignalsLost) queueMicrotask(() => listeners.get(to)?.(from, signal));
  };
  const meshes = presences.map(({ id: self }) => {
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
  return { meshes, media, clock, letSignalsThrough };
}

/** Three Players who are connected with each other, with everything off. */
async function connectedPlayers() {
  const seated = [
    { id: "anna", seat: "s1" }, { id: "ben", seat: "s2" }, { id: "clara", seat: "s3" },
  ];
  const { meshes, media, clock } = meshesOf(seated);
  await everythingDelivered();
  const [anna, ben, clara] = meshes;
  return { anna, ben, clara, media, clock };
}

test("a text sent to a person arrives only at their page, with the sender the connection tells", async () => {
  const { anna, ben, clara } = await connectedPlayers();
  const heardByBen = vi.fn();
  const heardByClara = vi.fn();
  ben.onText(heardByBen);
  clara.onText(heardByClara);

  const wasSent = anna.sendText("s2", '{"from":"s3"}');
  await everythingDelivered();

  expect(wasSent).toBe(true);
  expect(heardByBen.mock.calls).toEqual([["s1", '{"from":"s3"}']]);
  expect(heardByClara).not.toHaveBeenCalled();
});

test("whoever waits in vain for a first offer counts the connection as failed, and a later one starts the first attempt", async () => {
  const seated = [{ id: "moderator" }, { id: "anna", seat: "s1" }];
  const { meshes, clock, letSignalsThrough } = meshesOf(seated, { loseSignals: true });
  const [moderator] = meshes;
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

test("without a direct connection a text is not sent, nor kept for the next one", async () => {
  const { anna, ben, media, clock } = await connectedPlayers();
  const heardByBen = vi.fn();
  ben.onText(heardByBen);
  media.breakLinksBetween("anna", "ben");

  const toBen = anna.sendText("s2", "lost");
  const toNobody = anna.sendText("s4", "lost");
  clock.advance(RETRY_PAUSE_MS);
  await everythingDelivered();
  const afterwards = anna.sendText("s2", "later");
  await everythingDelivered();

  expect([toBen, toNobody, afterwards]).toEqual([false, false, true]);
  expect(heardByBen.mock.calls).toEqual([["s1", "later"]]);
});

test("a text that arrives after the connection was closed is not heard", async () => {
  const { anna, ben } = await connectedPlayers();
  const heardByBen = vi.fn();
  ben.onText(heardByBen);

  anna.sendText("s2", "too late");
  ben.close();
  await everythingDelivered();

  expect(heardByBen).not.toHaveBeenCalled();
});

test.each([
  {
    when: "by day from a talk with someone else, without the voice", camerasHidden: false,
    talkWith: "s3", isSeen: true, isHeard: false,
  },
  { when: "by night at the table", camerasHidden: true, isSeen: false, isHeard: true },
])("a picture that still arrives is shown $when: $isSeen", async ({ camerasHidden, talkWith, isSeen, isHeard }) => {
  const { anna, ben, media } = await connectedPlayers();
  ben.turnCamera(true);
  ben.turnMicrophone(true);
  await everythingDelivered();
  const talk = talkWith === undefined ? undefined : { size: 2, reached: new Set([talkWith]) };

  anna.followPlace({ camerasHidden, seatCount: 3, talk });

  const [{ picture }] = media.cameras;
  const [{ sound }] = media.microphones;
  expect(media.arriving("anna", "ben")).toMatchObject({ picture, sound });
  const ofBen = get(anna.others).find(({ presence }) => presence.id === "ben");
  expect(ofBen?.picture).toBe(isSeen ? picture : undefined);
  expect(ofBen?.sound).toBe(isHeard ? sound : undefined);
});
