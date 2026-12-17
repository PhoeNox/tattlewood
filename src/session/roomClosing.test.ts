// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test, vi } from "vitest";
import { createRoomIdentity } from "../connection/invitation";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import type { PeerLink } from "../connection/room";
import { noNotes } from "../table/privateNotes";
import { FAREWELL_LIMIT_MS } from "./moderatorSession";
import { emptyGameStorage, emptyPlayerStorage, moderatorOf, playerOf } from "./sessions.fixtures";

function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

test("a Moderator who leaves the Room closes it for every Player, and no browser keeps it", async () => {
  const room = inMemoryRoom();
  const gameStorage = emptyGameStorage();
  gameStorage.keepRoom(createRoomIdentity());
  const moderator = moderatorOf(room.host(), gameStorage);
  const annaStorage = emptyPlayerStorage();
  const anna = playerOf(room.join(), "Anna", annaStorage);
  playerOf(room.join(), "Ben");
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  const dora = playerOf(room.join(), "Dora");
  await everythingDelivered();
  const [, ben] = get(moderator.game).seats.map((seat) => seat.id);
  anna.note({ seat: ben, note: "Watches the harbour" });

  moderator.leave();
  await everythingDelivered();

  expect([anna, dora].map((player) => get(player.state))).toEqual(["roomClosed", "roomClosed"]);
  expect(get(anna.notes)).toEqual(noNotes);
  expect(annaStorage.seat()).toBeUndefined();
  expect(annaStorage.notes()).toEqual({ notes: noNotes });
  expect(gameStorage.room()).toBeUndefined();
  expect(gameStorage.game()).toBeUndefined();
  expect(gameStorage.seatProofs()).toEqual({});

  const later = moderatorOf(room.host(), emptyGameStorage());
  await everythingDelivered();
  expect(get(later.arrivals)).toEqual([]);
});

test("a Player whose link opens just after the Moderator left is told the Room is closed", async () => {
  const room = inMemoryRoom();
  const hosted = room.host();
  let welcome: (link: PeerLink) => void = () => {};
  const moderator = moderatorOf({ ...hosted, onArrival: (listener) => (welcome = listener) });
  const anna = playerOf(room.join(), "Anna");

  moderator.leave();
  hosted.onArrival(welcome);
  await everythingDelivered();

  expect(get(anna.state)).toBe("roomClosed");
});

test("the Moderator cuts the link of a Player who does not take the news of the closed Room", async () => {
  vi.useFakeTimers();
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const link = await room.join().connect();
  const received: unknown[] = [];
  link.onMessage((text) => received.push(JSON.parse(text)));
  let isClosed = false;
  void link.closed.then(() => (isClosed = true));

  moderator.leave();
  await vi.advanceTimersByTimeAsync(FAREWELL_LIMIT_MS - 1);
  expect(received).toEqual([{ type: "roomClosed" }]);
  expect(isClosed).toBe(false);

  await vi.advanceTimersByTimeAsync(1);
  expect(isClosed).toBe(true);
  vi.useRealTimers();
});
