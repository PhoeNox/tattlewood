// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { JoinedRoom, PeerLink } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import { inMemoryMedia } from "../media/inMemoryMedia.fixtures";
import { ANSWER_LIMIT } from "../media/mesh";
import type { PresenceId } from "../media/presence";
import { ATTEMPT_LIMIT_MS, RETRY_PAUSE_MS } from "../media/steadyLink";
import { LONGEST_SIGNAL, writeMessage, type ModeratorMessage } from "./messages";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import { SIGNAL_LIMIT } from "./seatLinks";
import { ABSENCE_LIMIT_MS } from "./seatPresences";
import {
  emptyGameStorage, emptyPlayerStorage, everythingDelivered, fakeClock, helloOf, moderatorOf,
  playerOf,
} from "./sessions.fixtures";

/** One clock and one network for everyone, as at a real table. */
async function tableOf(...names: string[]) {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const gameStorage = emptyGameStorage();
  const host = () => moderatorOf(room.host(), gameStorage, clock, media);
  const join = (name: string, storage = emptyPlayerStorage()) =>
    playerOf(room.join(), name, storage, clock, media);
  const pass = async (milliseconds: number) => {
    await everythingDelivered();
    clock.advance(milliseconds);
    await everythingDelivered();
  };
  const moderator = host();
  const storages = names.map(() => emptyPlayerStorage());
  const players = names.map((name, index) => join(name, storages[index]));
  await everythingDelivered();
  await admitEveryone(moderator);
  return { room, media, clock, gameStorage, host, join, pass, moderator, storages, players };
}

async function admitEveryone(moderator: ModeratorSession) {
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  await everythingDelivered();
}

/** Whom this person takes part with, by name, and how far their connection is. */
function othersOf(session: ModeratorSession | PlayerSession, moderator: ModeratorSession) {
  const { seats } = get(moderator.game);
  const nameOf = (id?: string) =>
    id === undefined ? "Moderator" : seats.find((seat) => seat.id === id)?.playerName ?? id;
  const others = get(session.mesh.others);
  return Object.fromEntries(
    others.map(({ presence, connection }) => [nameOf(presence.seat), connection]),
  );
}

test("the Moderator and every Player with a Seat are connected with each other", async () => {
  const { moderator, players, join } = await tableOf("Anna", "Ben");
  const clara = join("Clara");
  await everythingDelivered();

  expect(othersOf(moderator, moderator)).toEqual({ Anna: "connected", Ben: "connected" });
  expect(othersOf(players[0], moderator)).toEqual({ Moderator: "connected", Ben: "connected" });
  expect(othersOf(clara, moderator)).toEqual({});

  await admitEveryone(moderator);

  expect(othersOf(moderator, moderator))
    .toEqual({ Anna: "connected", Ben: "connected", Clara: "connected" });
  expect(othersOf(players[1], moderator))
    .toEqual({ Moderator: "connected", Anna: "connected", Clara: "connected" });
  expect(othersOf(clara, moderator))
    .toEqual({ Moderator: "connected", Anna: "connected", Ben: "connected" });
});

test("whoever waits for admission learns nothing about who takes part", async () => {
  const { room, players } = await tableOf("Anna");
  const link = await room.join().connect();
  const received: string[] = [];
  link.onMessage((text) => received.push(text));
  const [{ presence }] = get(players[0].mesh.others);

  link.send(helloOf("Clara"));
  link.send(writeMessage({ type: "signal", to: presence.id, signal: "let me in" }));
  await everythingDelivered();

  expect(received).toEqual([]);
});

test("a Player who reloads is connected with everyone again", async () => {
  const { moderator, players, storages, join } = await tableOf("Anna", "Ben");

  players[0].close();
  const anna = join("Anna", storages[0]);
  await everythingDelivered();

  expect(othersOf(anna, moderator)).toEqual({ Moderator: "connected", Ben: "connected" });
  expect(othersOf(moderator, moderator)).toEqual({ Anna: "connected", Ben: "connected" });
  expect(othersOf(players[1], moderator)).toEqual({ Moderator: "connected", Anna: "connected" });
});

test("a Moderator who reloads is connected again, and the Players stay so all the time", async () => {
  const { moderator, players, media, host, pass } = await tableOf("Anna", "Ben");
  const [anna, ben] = players;
  const connectionsOfAnna: unknown[] = [];
  anna.mesh.others.subscribe(() => connectionsOfAnna.push(othersOf(anna, moderator).Ben));

  moderator.close();
  await pass(ABSENCE_LIMIT_MS);
  expect(othersOf(anna, moderator)).toEqual({ Moderator: "failed", Ben: "connected" });
  const attemptsBefore = media.turnRelays.length;
  const returned = host();
  await everythingDelivered();

  expect(othersOf(returned, returned)).toEqual({ Anna: "connected", Ben: "connected" });
  expect(othersOf(anna, returned)).toEqual({ Ben: "connected", Moderator: "connected" });
  expect(othersOf(ben, returned)).toEqual({ Anna: "connected", Moderator: "connected" });
  expect(new Set(connectionsOfAnna)).toEqual(new Set(["connected"]));
  expect(media.turnRelays.length - attemptsBefore).toBe(4);
});

/** A Player whose game connection the test can cut and let through again. */
function cuttable(room: JoinedRoom) {
  let cut = () => {};
  let letThrough = () => {};
  let passable = Promise.resolve();
  const connect = async () => {
    await passable;
    const link = await room.connect();
    cut = () => {
      passable = new Promise((resolve) => (letThrough = resolve));
      link.close();
    };
    return link;
  };
  return { room: { ...room, connect }, cut: () => cut(), letThrough: () => letThrough() };
}

test("the Players stay connected with each other while the Moderator has no network", async () => {
  const { room, media, clock, moderator, pass } = await tableOf();
  const lines = ["Anna", "Ben", "Clara"].map((name) => {
    const line = cuttable(room.join());
    return { ...line, player: playerOf(line.room, name, emptyPlayerStorage(), clock, media) };
  });
  await everythingDelivered();
  await admitEveryone(moderator);
  const [anna, ben, clara] = lines;
  const bensConnections: unknown[] = [];
  ben.player.mesh.others.subscribe(() => bensConnections.push(othersOf(ben.player, moderator).Anna));

  lines.forEach((line) => line.cut());
  await pass(10 * ABSENCE_LIMIT_MS);
  expect(othersOf(moderator, moderator)).toEqual({});
  anna.letThrough();
  await everythingDelivered();
  expect(Object.keys(othersOf(moderator, moderator))).toEqual(["Anna", "Ben", "Clara"]);
  await pass(ABSENCE_LIMIT_MS - 1);
  ben.letThrough();
  await pass(1);

  expect(new Set(bensConnections)).toEqual(new Set(["connected"]));
  expect(Object.keys(othersOf(anna.player, moderator))).toEqual(["Moderator", "Ben"]);

  clara.letThrough();
  await pass(RETRY_PAUSE_MS);
  expect(othersOf(clara.player, moderator)).toEqual(
    { Moderator: "connected", Anna: "connected", Ben: "connected" },
  );
});

test("the Moderator stops trying to connect once the only Player has left", async () => {
  const { moderator, players, storages, media, join, pass } = await tableOf("Anna");

  players[0].close();
  await pass(ABSENCE_LIMIT_MS - 1);
  expect(Object.keys(othersOf(moderator, moderator))).toEqual(["Anna"]);
  await pass(1);
  expect(othersOf(moderator, moderator)).toEqual({});
  const attemptsBefore = media.turnRelays.length;
  await pass(10 * ABSENCE_LIMIT_MS);
  expect(media.turnRelays).toHaveLength(attemptsBefore);

  join("Anna", storages[0]);
  await everythingDelivered();
  expect(othersOf(moderator, moderator)).toEqual({ Anna: "connected" });
});

test("a kept Room that is opened again with nobody there soon has only empty frames", async () => {
  const { moderator, players, gameStorage, host, pass } = await tableOf("Anna", "Ben");
  players.forEach((player) => player.close());
  moderator.close();
  await everythingDelivered();

  const returned = host();
  await pass(ABSENCE_LIMIT_MS);

  expect(othersOf(returned, returned)).toEqual({});
  expect(gameStorage.presences().current).toHaveLength(2);
});

/** The browser of a Player that was changed to go on after its Seat is gone. */
function neverDismissed(room: JoinedRoom): JoinedRoom {
  const connect = async () => {
    const link = await room.connect();
    let isDismissed = false;
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      isDismissed ||= text.includes("seatDeleted");
      if (!isDismissed) listener(text);
    });
    return { ...link, onMessage };
  };
  return { ...room, connect };
}

test.each(["deleted", "given away"])(
  "once their Seat is %s, a Player loses every connection, whatever their browser does",
  async (fate) => {
    const { moderator, players, room, media, clock, join, pass } = await tableOf("Anna");
    const joined = neverDismissed(room.join());
    const ben = playerOf(joined, "Ben", emptyPlayerStorage(), clock, media);
    await everythingDelivered();
    await admitEveryone(moderator);
    expect(othersOf(ben, moderator)).toEqual({ Moderator: "connected", Anna: "connected" });
    const seat = get(moderator.game).seats[1].id;

    if (fate === "deleted") {
      moderator.act({ type: "deleteSeat", seat });
    } else {
      join("Clara");
      await everythingDelivered();
      moderator.admit(get(moderator.arrivals)[0].id, seat);
    }
    await everythingDelivered();

    const remaining = fate === "deleted" ? {} : { Clara: "connected" };
    for (const milliseconds of [0, RETRY_PAUSE_MS, ATTEMPT_LIMIT_MS]) {
      await pass(milliseconds);
      expect(Object.values(othersOf(ben, moderator))).not.toContain("connected");
      expect(othersOf(moderator, moderator)).toEqual({ Anna: "connected", ...remaining });
      expect(othersOf(players[0], moderator)).toEqual({ Moderator: "connected", ...remaining });
    }
  },
);

test("the Seat of an absent Player is dropped by everyone at once when it is deleted", async () => {
  const { moderator, players, gameStorage } = await tableOf("Anna", "Ben");
  players[1].close();
  await everythingDelivered();

  moderator.act({ type: "deleteSeat", seat: get(moderator.game).seats[1].id });
  await everythingDelivered();

  expect(othersOf(players[0], moderator)).toEqual({ Moderator: "connected" });
  expect(gameStorage.presences().current.map(({ seat }) => seat))
    .toEqual(get(moderator.game).seats.map(({ id }) => id));
});

/** A Player played by the test, who can claim and send anything. */
async function seatedByHand(
  { room, moderator }: Awaited<ReturnType<typeof tableOf>>, playerName: string, id: PresenceId,
) {
  const link = await room.join().connect();
  const received: ModeratorMessage[] = [];
  link.onMessage((text) => received.push(JSON.parse(text) as ModeratorMessage));
  link.send(helloOf(playerName, { id, openedAt: 0 }));
  await everythingDelivered();
  await admitEveryone(moderator);
  const signals = () => received.filter((message) => message.type === "signal");
  return { link, received, signals };
}

test("the Moderator names the sender of a signal and drops one that is too long", async () => {
  const table = await tableOf();
  const anna = await seatedByHand(table, "Anna", "anna");
  const ben = await seatedByHand(table, "Ben", "ben");
  const before = ben.signals().length;

  const longest = "x".repeat(LONGEST_SIGNAL);
  anna.link.send(JSON.stringify({ type: "signal", to: "ben", from: "clara", signal: "real" }));
  anna.link.send(JSON.stringify({ type: "signal", to: "ben", signal: `${longest}x` }));
  anna.link.send(JSON.stringify({ type: "signal", to: "ben", signal: longest }));
  await everythingDelivered();

  expect(ben.signals().slice(before)).toEqual([
    { type: "signal", from: "anna", signal: "real" },
    { type: "signal", from: "anna", signal: longest },
  ]);
});

test("a Player cannot take part as the Moderator or as someone with another Seat", async () => {
  const table = await tableOf();
  const { moderator } = table;
  const anna = await seatedByHand(table, "Anna", "anna");
  const ben = await seatedByHand(table, "Ben", "ben");
  const { roster } = ben.received.findLast((message) => message.type === "roster")!;
  const signalsBefore = ben.signals().length;

  const posing = [
    await seatedByHand(table, "Clara", "anna"),
    await seatedByHand(table, "Dora", roster.presences[0].id),
  ];
  posing.forEach(({ link }) =>
    link.send(writeMessage({ type: "signal", to: "ben", signal: "posing" })));
  anna.link.send(writeMessage({ type: "signal", to: "ben", signal: "real" }));
  await everythingDelivered();

  expect(posing.map(({ received }) => received.filter((message) => message.type === "roster")))
    .toEqual([[{ type: "roster", roster }], [{ type: "roster", roster }]]);
  expect(ben.signals().slice(signalsBefore))
    .toEqual([{ type: "signal", from: "anna", signal: "real" }]);
  expect(get(moderator.game).seats).toHaveLength(4);
});

test("a Presence that ended stays with its Seat, also after the Moderator reloads", async () => {
  const table = await tableOf("Clara");
  const { host, pass, players: [clara] } = table;
  let { moderator } = table;
  const anna = await seatedByHand(table, "Anna", "anna");
  const [earlierModerator] = get(clara.mesh.others).map(({ presence }) => presence.id);
  anna.link.close();
  await pass(ABSENCE_LIMIT_MS);
  expect(othersOf(clara, moderator)).toEqual({ Moderator: "connected" });

  await seatedByHand(table, "Ben", "anna");
  expect(othersOf(clara, moderator)).toEqual({ Moderator: "connected" });
  moderator.close();
  await everythingDelivered();
  moderator = host();
  await seatedByHand({ ...table, moderator }, "Dora", "anna");
  await seatedByHand({ ...table, moderator }, "Emil", earlierModerator);

  expect(othersOf(clara, moderator)).toEqual({ Moderator: "connected" });
  expect(othersOf(moderator, moderator)).toEqual({ Clara: "connected" });
});

test("a Player cannot flood another one with signals or connections, also by returning", async () => {
  const table = await tableOf("Clara");
  const { room, media, clock, moderator, players: [clara] } = table;
  const ben = await seatedByHand(table, "Ben", "ben");
  const anna = await seatedByHand(table, "Anna", "!anna");
  const claraId = get(moderator.mesh.others)[0].presence.id;
  const seatProof = anna.received.find((message) => message.type === "seatProof")!.proof;
  let link = anna.link;
  let attempt = 0;
  const flood = async () => {
    for (let sent = 0; sent < 100; sent += 1) {
      attempt += 1;
      const signal = JSON.stringify({ attempt, signal: "offer" });
      link.send(writeMessage({ type: "signal", to: "ben", signal }));
      link.send(writeMessage({ type: "signal", to: claraId, signal }));
    }
    await everythingDelivered();
  };
  const fromAnna = () => ben.signals().filter(({ from }) => from.startsWith("!anna")).length;
  const connectionsBefore = media.turnRelays.length;

  await flood();
  link.close();
  link = await room.join().connect();
  const presence = { id: "!anna again", openedAt: 1 };
  link.send(writeMessage({ type: "hello", playerName: "Anna", seatProof, presence }));
  await flood();

  expect(fromAnna()).toBe(SIGNAL_LIMIT.uses);
  expect(media.turnRelays.length - connectionsBefore).toBeLessThanOrEqual(ANSWER_LIMIT.uses);
  expect(get(clara.state)).toBe("seated");

  clock.advance(SIGNAL_LIMIT.milliseconds);
  await flood();
  expect(fromAnna()).toBe(2 * SIGNAL_LIMIT.uses);
});

test("at the largest table everyone is connected at once when the Moderator returns", async () => {
  const names = Array.from({ length: 20 }, (_, index) => `Player ${index + 1}`);
  const { moderator, players, media, host, pass } = await tableOf(...names);
  moderator.close();
  media.breakLinks();
  await everythingDelivered();
  const returned = host();
  await everythingDelivered();
  await pass(RETRY_PAUSE_MS);

  for (const person of [returned, ...players]) {
    const connections = Object.values(othersOf(person, returned));
    expect(connections).toEqual(Array(20).fill("connected"));
  }
});

/** A Player whose first link dies unnoticed by the Moderator, so that they knock twice. */
function knockingTwice(room: JoinedRoom) {
  let loseLink = () => {};
  const connect = async () => {
    const link = await room.connect();
    let isLost = false;
    const lost = new Promise<void>((resolve) => {
      loseLink = () => {
        isLost = true;
        resolve();
      };
    });
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      if (!isLost) listener(text);
    });
    return { ...link, onMessage, closed: Promise.race([link.closed, lost]) };
  };
  return { room: { ...room, connect }, loseLink: () => loseLink() };
}

test.each(["deleted", "given away"])(
  "a page seated twice takes part from the second Seat once the first one is %s, for everyone",
  async (fate) => {
    const { room, media, clock, moderator, join, pass } = await tableOf();
    const benLine = cuttable(room.join());
    const ben = playerOf(benLine.room, "Ben", emptyPlayerStorage(), clock, media);
    const annaLine = knockingTwice(room.join());
    const anna = playerOf(annaLine.room, "Anna", emptyPlayerStorage(), clock, media);
    await everythingDelivered();
    annaLine.loseLink();
    await everythingDelivered();
    await admitEveryone(moderator);
    benLine.cut();
    await everythingDelivered();
    const [first, second] = get(moderator.game).seats
      .filter((seat) => seat.playerName === "Anna").map((seat) => seat.id);

    if (fate === "deleted") {
      moderator.act({ type: "deleteSeat", seat: first });
    } else {
      join("Clara");
      await everythingDelivered();
      moderator.admit(get(moderator.arrivals)[0].id, first);
    }
    await everythingDelivered();
    benLine.letThrough();
    await pass(0);
    await pass(ATTEMPT_LIMIT_MS);
    await pass(RETRY_PAUSE_MS);

    const connections = get(ben.mesh.others).map(({ presence, connection }) =>
      [presence.seat, connection]);
    const clara = fate === "deleted" ? [] : [[first, "connected"]];
    expect(connections).toHaveLength(2 + clara.length);
    expect(connections).toEqual(
      expect.arrayContaining([[undefined, "connected"], [second, "connected"], ...clara]),
    );
    expect(othersOf(anna, moderator)).toMatchObject({ Moderator: "connected", Ben: "connected" });
  },
);

test("of several tabs with one Seat the one opened last takes part, and after it an older one", async () => {
  const { moderator, players, storages, join, pass } = await tableOf("Anna", "Ben");
  const [olderTab, ben] = players;
  const everyone = { Moderator: "connected", Ben: "connected" };
  await pass(1);

  const laterTab = join("Anna", storages[0]);
  await everythingDelivered();

  expect(othersOf(olderTab, moderator)).toEqual({});
  expect(othersOf(laterTab, moderator)).toEqual(everyone);
  expect(othersOf(ben, moderator)).toEqual({ Moderator: "connected", Anna: "connected" });

  laterTab.close();
  await pass(ABSENCE_LIMIT_MS - 1);
  expect(othersOf(olderTab, moderator)).toEqual({});
  await pass(1);
  expect(othersOf(olderTab, moderator)).toEqual(everyone);
});

test("a later tab takes part also when the older one returns first to a reloaded Moderator", async () => {
  const { moderator, players, storages, join, pass, host } = await tableOf("Anna");
  await pass(1);
  const laterTab = join("Anna", storages[0]);
  await everythingDelivered();

  moderator.close();
  await everythingDelivered();
  const returned = host();
  await everythingDelivered();

  expect(othersOf(players[0], returned)).toEqual({});
  expect(othersOf(laterTab, returned)).toEqual({ Moderator: "connected" });
});

test("an absent Player counts as not connected until they no longer take part", async () => {
  const { moderator, players, pass } = await tableOf("Anna", "Ben");

  players[1].close();
  await pass(ABSENCE_LIMIT_MS - 1);
  expect(othersOf(moderator, moderator)).toEqual({ Anna: "connected", Ben: expect.any(String) as string });
  expect(othersOf(players[0], moderator).Ben).not.toBe("connected");

  await pass(1);
  expect(othersOf(moderator, moderator)).toEqual({ Anna: "connected" });
  expect(othersOf(players[0], moderator)).toEqual({ Moderator: "connected" });
});

test("a failed connection is tried again, and the game goes on meanwhile", async () => {
  const { moderator, players, media, pass } = await tableOf("Anna", "Ben");
  const [anna, ben] = players;

  media.block(true);
  media.breakLinks();
  expect(othersOf(anna, moderator)).toEqual({ Moderator: "failed", Ben: "failed" });
  await pass(RETRY_PAUSE_MS);
  expect(othersOf(anna, moderator)).toEqual({ Moderator: "connecting", Ben: "connecting" });
  await pass(ATTEMPT_LIMIT_MS);
  expect(othersOf(anna, moderator)).toEqual({ Moderator: "failed", Ben: "failed" });
  moderator.act({
    type: "moveSeat", seat: get(moderator.game).seats[0].id, direction: "clockwise",
  });
  await everythingDelivered();
  expect(get(anna.state)).toBe("seated");
  expect(get(ben.view)?.seats.map((seat) => seat.playerName)).toEqual(["Ben", "Anna"]);

  media.block(false);
  await pass(RETRY_PAUSE_MS);

  expect(othersOf(anna, moderator)).toEqual({ Moderator: "connected", Ben: "connected" });
  expect(othersOf(ben, moderator)).toEqual({ Moderator: "connected", Anna: "connected" });
});

test("a signal that arrives after its attempt was given up opens no connection", async () => {
  const { room, media, clock, moderator, pass } = await tableOf();
  const held: (() => void)[] = [];
  const joined = room.join();
  const connect = async () => {
    const link = await joined.connect();
    const send = (text: string) =>
      text.includes('"signal"') ? void held.push(() => link.send(text)) : link.send(text);
    return { ...link, send };
  };
  const anna = playerOf({ ...joined, connect }, "Anna", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  expect(held).toHaveLength(1);
  await pass(ATTEMPT_LIMIT_MS);
  await pass(RETRY_PAUSE_MS);
  expect(held).toHaveLength(2);

  held[0]();
  await everythingDelivered();

  expect(othersOf(anna, moderator)).toEqual({ Moderator: "connecting" });
  expect(othersOf(moderator, moderator)).toEqual({ Anna: "connecting" });
});

test("the TURN relay of the Moderator serves every direct connection, a new one from then on", async () => {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const first: TurnRelay = { url: "turn:one.example", username: "table", credential: "one" };
  const second: TurnRelay = { ...first, url: "turn:two.example" };
  let turnRelay = first;
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock, media, () => turnRelay);
  ["Anna", "Ben"].forEach((name) => playerOf(room.join(), name, emptyPlayerStorage(), clock, media));
  await everythingDelivered();
  await admitEveryone(moderator);
  expect(media.turnRelays).toEqual(Array(6).fill(first));

  turnRelay = second;
  moderator.turnRelayChanged();
  await everythingDelivered();
  expect(media.turnRelays).toHaveLength(6);
  media.breakLinks();
  clock.advance(RETRY_PAUSE_MS);
  await everythingDelivered();

  expect(media.turnRelays.slice(6)).toEqual(Array(6).fill(second));
});

test("the saved game and the views hold nothing about who takes part", async () => {
  const { moderator, players, gameStorage } = await tableOf("Anna", "Ben");
  const ids = [...get(moderator.mesh.others), ...get(players[0].mesh.others)]
    .map(({ presence }) => presence.id);

  const kept = JSON.stringify([gameStorage.game(), get(players[0].view)]);

  expect(ids).toHaveLength(4);
  ids.forEach((id) => expect(kept).not.toContain(id));
});

test("leaving the Room ends every connection and forgets who took part", async () => {
  const { moderator, players, gameStorage } = await tableOf("Anna", "Ben");

  moderator.leave();
  await everythingDelivered();

  expect([moderator, ...players].map((person) => get(person.mesh.others))).toEqual([[], [], []]);
  expect(gameStorage.presences()).toEqual({ current: [], known: [] });
});
