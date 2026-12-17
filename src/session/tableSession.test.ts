// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test, vi } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import { ConnectionFailed, type PeerLink } from "../connection/room";
import type { PlayerView } from "../table/playerView";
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

test("a Player is told why an attempt failed, while the attempts go on", async () => {
  vi.useFakeTimers();
  const room = inMemoryRoom();
  const joined = room.join();
  const relaysFailed = new ConnectionFailed("relaysUnreachable");
  const connect = vi.fn(joined.connect).mockRejectedValueOnce(relaysFailed);
  const player = openPlayerSession({ ...joined, connect }, "Anna");
  await vi.advanceTimersByTimeAsync(ATTEMPT_PAUSE_MS - 1);
  expect(get(player.state)).toBe("relaysUnreachable");
  expect(connect).toHaveBeenCalledTimes(1);

  const moderator = openModeratorSession(room.host());
  await vi.advanceTimersByTimeAsync(1);
  vi.useRealTimers();

  expect(waitingNames(moderator)).toEqual(["Anna"]);
  expect(get(player.state)).toBe("waiting");
});

function seatsOf(view: PlayerView | undefined): string[] | undefined {
  return view?.seats.map((seat) => seat.playerName);
}

function ownNameOf(view: PlayerView | undefined): string | undefined {
  return view?.seats.find((seat) => seat.id === view.ownSeat)?.playerName;
}

async function seatedTable(...names: string[]) {
  const room = inMemoryRoom();
  const moderator = openModeratorSession(room.host());
  const players = names.map((name) => openPlayerSession(room.join(), name));
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  await everythingDelivered();
  const seatIds = get(moderator.game).seats.map((seat) => seat.id);
  return { room, moderator, players, seatIds };
}

test("a waiting Player sees no table until the Moderator admits them", async () => {
  const room = inMemoryRoom();
  const moderator = openModeratorSession(room.host());
  const player = openPlayerSession(room.join(), "Anna");
  await everythingDelivered();
  expect(get(player.view)).toBeUndefined();

  const [arrival] = get(moderator.arrivals);
  moderator.admit(arrival.id);
  await everythingDelivered();

  expect(waitingNames(moderator)).toEqual([]);
  expect(get(moderator.game).seats.map((seat) => seat.playerName)).toEqual(["Anna"]);
  expect(get(player.state)).toBe("seated");
  expect(seatsOf(get(player.view))).toEqual(["Anna"]);
});

test("after every change each Player receives a whole view made for them", async () => {
  const { moderator, players, seatIds } = await seatedTable("Anna", "Ben", "Clara");

  moderator.act({ type: "moveSeat", seat: seatIds[0], direction: "clockwise" });
  await everythingDelivered();

  const views = players.map((player) => get(player.view));
  expect(views.map(seatsOf)).toEqual([
    ["Ben", "Anna", "Clara"],
    ["Ben", "Anna", "Clara"],
    ["Ben", "Anna", "Clara"],
  ]);
  expect(views.map(ownNameOf)).toEqual(["Anna", "Ben", "Clara"]);
});

test("a Player whose Seat is deleted is told so and does not knock again", async () => {
  const { moderator, players, seatIds } = await seatedTable("Anna", "Ben", "Clara");
  const [anna, ben] = players;

  moderator.act({ type: "deleteSeat", seat: seatIds[1] });
  await everythingDelivered();
  expect(get(ben.state)).toBe("seatDeleted");
  expect(seatsOf(get(anna.view))).toEqual(["Anna", "Clara"]);

  moderator.act({ type: "moveSeat", seat: seatIds[0], direction: "clockwise" });
  await everythingDelivered();

  expect(seatsOf(get(anna.view))).toEqual(["Clara", "Anna"]);
  expect(seatsOf(get(ben.view))).toEqual(["Anna", "Ben", "Clara"]);
  expect(get(ben.state)).toBe("seatDeleted");
  expect(waitingNames(moderator)).toEqual([]);
});

test("the Moderator sends nothing more to a deleted Seat, even if its Player stays", async () => {
  const room = inMemoryRoom();
  const moderator = openModeratorSession(room.host());
  const link = await room.join().connect();
  const received: unknown[] = [];
  link.onMessage((text) => received.push(JSON.parse(text)));
  link.send(JSON.stringify({ type: "hello", playerName: "Anna" }));
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id);
  const [seat] = get(moderator.game).seats;

  moderator.act({ type: "deleteSeat", seat: seat.id });
  link.send(JSON.stringify({ type: "hello", playerName: "Anna" }));
  await everythingDelivered();
  moderator.act({ type: "moveSeat", seat: seat.id, direction: "clockwise" });
  await everythingDelivered();

  expect(received).toEqual([
    { type: "view", view: { ownSeat: seat.id, seats: [{ id: seat.id, playerName: "Anna" }] } },
    { type: "seatDeleted" },
  ]);
  expect(waitingNames(moderator)).toEqual([]);
});

test("the Moderator sees which Seats have no connected Player", async () => {
  const { moderator, players, seatIds } = await seatedTable("Anna", "Ben");
  expect(get(moderator.connectedSeats)).toEqual(new Set(seatIds));

  players[0].close();
  await everythingDelivered();

  expect(get(moderator.connectedSeats)).toEqual(new Set([seatIds[1]]));
  expect(get(moderator.game).seats.map((seat) => seat.playerName)).toEqual(["Anna", "Ben"]);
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
