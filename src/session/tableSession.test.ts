// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test, vi } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import { ConnectionFailed, type PeerLink } from "../connection/room";
import { openModeratorSession, type ModeratorSession } from "./moderatorSession";
import { ATTEMPT_PAUSE_MS, openPlayerSession } from "./playerSession";

function waitingNames(moderator: ModeratorSession): string[] {
  return get(moderator.arrivals).map((arrival) => arrival.playerName);
}

function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

test("several Players who join at the same time wait at the Moderator by name", async () => {
  const room = inMemoryRoom();
  const moderator = openModeratorSession(room.host());

  const players = ["Anna", "Ben", "Clara"].map((name) => openPlayerSession(room.join(), name));
  expect(players.map((player) => get(player.state))).toEqual(["connecting", "connecting", "connecting"]);
  await everythingDelivered();

  expect(waitingNames(moderator)).toEqual(["Anna", "Ben", "Clara"]);
  expect(players.map((player) => get(player.state))).toEqual(["waiting", "waiting", "waiting"]);
});

test("a Player who comes before the Moderator connects once the Room is open", async () => {
  const room = inMemoryRoom();
  const player = openPlayerSession(room.join(), "Anna");
  await everythingDelivered();
  expect(get(player.state)).toBe("connecting");

  const moderator = openModeratorSession(room.host());
  await everythingDelivered();

  expect(waitingNames(moderator)).toEqual(["Anna"]);
  expect(get(player.state)).toBe("waiting");
});

test("a Player who leaves no longer waits at the Moderator", async () => {
  const room = inMemoryRoom();
  const moderator = openModeratorSession(room.host());
  const anna = openPlayerSession(room.join(), "Anna");
  openPlayerSession(room.join(), "Ben");
  await everythingDelivered();

  anna.close();
  await everythingDelivered();

  expect(waitingNames(moderator)).toEqual(["Ben"]);
});

test("a Player learns that the Room is gone and joins again when it returns", async () => {
  const room = inMemoryRoom();
  const moderator = openModeratorSession(room.host());
  const player = openPlayerSession(room.join(), "Anna");
  await everythingDelivered();

  moderator.close();
  await everythingDelivered();
  expect(get(player.state)).toBe("connecting");

  const returned = openModeratorSession(room.host());
  await everythingDelivered();
  expect(waitingNames(returned)).toEqual(["Anna"]);
  expect(get(player.state)).toBe("waiting");
});

test("a Player is told when the Moderator cannot be reached, while the attempts go on", async () => {
  vi.useFakeTimers();
  const room = inMemoryRoom();
  const joined = room.join();
  const connect = vi.fn(joined.connect).mockRejectedValueOnce(new ConnectionFailed());
  const player = openPlayerSession({ ...joined, connect }, "Anna");
  await vi.advanceTimersByTimeAsync(ATTEMPT_PAUSE_MS - 1);
  expect(get(player.state)).toBe("unreachable");
  expect(connect).toHaveBeenCalledTimes(1);

  const moderator = openModeratorSession(room.host());
  await vi.advanceTimersByTimeAsync(1);
  vi.useRealTimers();

  expect(waitingNames(moderator)).toEqual(["Anna"]);
  expect(get(player.state)).toBe("waiting");
});

test.each([
  "not json",
  "null",
  JSON.stringify({ type: "unknown", playerName: "Anna" }),
  JSON.stringify({ type: "hello" }),
  JSON.stringify({ type: "hello", playerName: 7 }),
  JSON.stringify({ type: "hello", playerName: "  " }),
])("the Moderator ignores the message %j and still takes a valid one", async (message) => {
  const room = inMemoryRoom();
  const moderator = openModeratorSession(room.host());
  const link: PeerLink = await room.join().connect();

  link.send(message);
  await everythingDelivered();
  expect(waitingNames(moderator)).toEqual([]);

  link.send(JSON.stringify({ type: "hello", playerName: " Anna " }));
  await everythingDelivered();
  expect(waitingNames(moderator)).toEqual(["Anna"]);
});
