// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test, vi } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { ConnectionFailed, type PeerLink } from "../connection/room";
import { defaultChatSettings } from "../content/chatSettings";
import { islandPair } from "../content/testing/islandContent";
import type { Game } from "../table/game";
import { tonightsOrder } from "../table/nightOrder";
import { currentNomination } from "../table/nomination";
import type { PlayerView } from "../table/playerView";
import { noNotes } from "../table/privateNotes";
import { phaseThatCounts } from "../table/stage";
import { writeMessage } from "./messages";
import type { ModeratorSession } from "./moderatorSession";
import { ATTEMPT_PAUSE_MS } from "./playerSession";
import {
  emptyGameStorage, emptyPlayerStorage, everythingDelivered, fakeClock, helloOf, moderatorOf, playerOf,
} from "./sessions.fixtures";

function waitingNames(moderator: ModeratorSession): string[] {
  return get(moderator.arrivals).map((arrival) => arrival.playerName);
}

test("several Players who join at the same time wait at the Moderator by name", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());

  const players = ["Anna", "Ben", "Clara"].map((name) => playerOf(room.join(), name));
  expect(players.map((player) => get(player.state))).toEqual(["connecting", "connecting", "connecting"]);
  await everythingDelivered();

  expect(waitingNames(moderator)).toEqual(["Anna", "Ben", "Clara"]);
  expect(players.map((player) => get(player.state))).toEqual(["waiting", "waiting", "waiting"]);
});

test("only the first hello on a link counts", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const link = await room.join().connect();
  link.send(helloOf("Anna"));
  playerOf(room.join(), "Ben");
  await everythingDelivered();
  const seatProof = crypto.randomUUID();
  const presence = { id: "page", openedAt: 0 };

  link.send(helloOf("Clara"));
  link.send(writeMessage({ type: "hello", playerName: "Clara", seatProof, presence }));
  await everythingDelivered();

  expect(waitingNames(moderator)).toEqual(["Anna", "Ben"]);
});

test("a Player who comes before the Moderator connects once the Room is open", async () => {
  const room = inMemoryRoom();
  const player = playerOf(room.join(), "Anna");
  await everythingDelivered();
  expect(get(player.state)).toBe("connecting");

  const moderator = moderatorOf(room.host());
  await everythingDelivered();

  expect(waitingNames(moderator)).toEqual(["Anna"]);
  expect(get(player.state)).toBe("waiting");
});

test("a Player who leaves no longer waits at the Moderator", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const anna = playerOf(room.join(), "Anna");
  playerOf(room.join(), "Ben");
  await everythingDelivered();

  anna.close();
  await everythingDelivered();

  expect(waitingNames(moderator)).toEqual(["Ben"]);
});

test("a Player learns that the Room is gone and joins again when it returns", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const player = playerOf(room.join(), "Anna");
  await everythingDelivered();

  moderator.close();
  await everythingDelivered();
  expect(get(player.state)).toBe("connecting");

  const returned = moderatorOf(room.host());
  await everythingDelivered();
  expect(waitingNames(returned)).toEqual(["Anna"]);
  expect(get(player.state)).toBe("waiting");
});

test("a Player is told why an attempt failed, while the attempts go on", async () => {
  const clock = fakeClock();
  const room = inMemoryRoom();
  const joined = room.join();
  const relaysFailed = new ConnectionFailed("relaysUnreachable");
  const connect = vi.fn(joined.connect).mockRejectedValueOnce(relaysFailed);
  const player = playerOf({ ...joined, connect }, "Anna", emptyPlayerStorage(), clock);
  await everythingDelivered();
  clock.advance(ATTEMPT_PAUSE_MS - 1);
  await everythingDelivered();
  expect(get(player.state)).toBe("relaysUnreachable");
  expect(connect).toHaveBeenCalledTimes(1);

  const moderator = moderatorOf(room.host());
  clock.advance(1);
  await everythingDelivered();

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
  const gameStorage = emptyGameStorage();
  const moderator = moderatorOf(room.host(), gameStorage);
  const playerStorages = names.map(() => emptyPlayerStorage());
  const players = names.map((name, index) => playerOf(room.join(), name, playerStorages[index]));
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  await everythingDelivered();
  const seatIds = get(moderator.game).seats.map((seat) => seat.id);
  return { room, gameStorage, moderator, playerStorages, players, seatIds };
}

test("a waiting Player sees no table until the Moderator admits them", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const player = playerOf(room.join(), "Anna");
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
  const moderator = moderatorOf(room.host());
  const link = await room.join().connect();
  const received: unknown[] = [];
  link.onMessage((text) => received.push(JSON.parse(text)));
  link.send(helloOf("Anna"));
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id);
  const [seat] = get(moderator.game).seats;

  moderator.act({ type: "deleteSeat", seat: seat.id });
  link.send(helloOf("Anna"));
  await everythingDelivered();
  moderator.act({ type: "moveSeat", seat: seat.id, direction: "clockwise" });
  await everythingDelivered();

  expect(received).toEqual([
    { type: "seatProof", proof: expect.any(String) as string },
    {
      type: "view",
      lastAction: 0,
      moderatorTime: 0,
      view: {
        gameNumber: 1,
        seatingNumber: 1,
        ownSeat: seat.id,
        rolesShown: false,
        seats: [{ id: seat.id, playerName: "Anna", alive: true, canVote: true, handOvers: 0 }],
        chatSettings: defaultChatSettings,
      },
    },
    { type: "chats", messages: [] },
    {
      type: "roster",
      roster: {
        presences: [
          { id: expect.any(String) as string }, { id: "!Anna", seat: seat.id, handOvers: 0 },
        ],
      },
    },
    {
      type: "talks",
      view: {
        camerasHidden: false, running: [], connected: ["moderator", seat.id], mayAsk: true,
        askedBy: [], asked: [], declinedBy: [],
      },
    },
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

test("a returning Moderator keeps the Seats, and the Players return to them", async () => {
  const { room, gameStorage, moderator, players, seatIds } = await seatedTable("Anna", "Ben");
  moderator.act({ type: "moveSeat", seat: seatIds[0], direction: "clockwise" });
  await everythingDelivered();

  moderator.close();
  await everythingDelivered();
  expect(players.map((player) => get(player.state))).toEqual(["connecting", "connecting"]);
  expect(seatsOf(get(players[0].view))).toEqual(["Ben", "Anna"]);

  const returned = moderatorOf(room.host(), gameStorage);
  expect(get(returned.game).seats.map((seat) => seat.id)).toEqual([seatIds[1], seatIds[0]]);
  await everythingDelivered();

  expect(waitingNames(returned)).toEqual([]);
  expect(get(returned.connectedSeats)).toEqual(new Set(seatIds));
  expect(players.map((player) => get(player.state))).toEqual(["seated", "seated"]);
  expect(players.map((player) => ownNameOf(get(player.view)))).toEqual(["Anna", "Ben"]);
});

test("a Player who reloads returns to their Seat without being admitted again", async () => {
  const { room, moderator, playerStorages, players, seatIds } = await seatedTable("Anna", "Ben");

  players[0].close();
  await everythingDelivered();
  const reloaded = playerOf(room.join(), "Anna", playerStorages[0]);
  await everythingDelivered();

  expect(waitingNames(moderator)).toEqual([]);
  expect(get(moderator.connectedSeats)).toEqual(new Set(seatIds));
  expect(get(moderator.game).seats).toHaveLength(2);
  expect(get(reloaded.state)).toBe("seated");
  expect(get(reloaded.view)?.ownSeat).toBe(seatIds[0]);
});

test("the Seat of an absent Player goes whole to a waiting one, and not back", async () => {
  const { room, moderator, playerStorages, players, seatIds } = await seatedTable("Anna", "Ben");
  players[0].close();
  const dora = playerOf(room.join(), "Dora");
  await everythingDelivered();
  const before = get(moderator.game).seats;

  moderator.admit(get(moderator.arrivals)[0].id, seatIds[0]);
  await everythingDelivered();

  expect(get(moderator.game).seats).toEqual([
    { ...before[0], playerName: "Dora", handOvers: 1 }, before[1],
  ]);
  expect(waitingNames(moderator)).toEqual([]);
  expect(get(dora.view)?.ownSeat).toBe(seatIds[0]);
  expect(seatsOf(get(players[1].view))).toEqual(["Dora", "Ben"]);

  const annaAgain = playerOf(room.join(), "Anna", playerStorages[0]);
  await everythingDelivered();

  expect(get(annaAgain.state)).toBe("seatDeleted");
  expect(get(annaAgain.view)).toBeUndefined();
  expect(playerStorages[0].seat()).toBeUndefined();
  expect(waitingNames(moderator)).toEqual([]);
});

test("a connected Player whose Seat goes to someone else is told so at once", async () => {
  const { room, moderator, players, seatIds } = await seatedTable("Anna");
  playerOf(room.join(), "Dora");
  await everythingDelivered();

  moderator.admit(get(moderator.arrivals)[0].id, seatIds[0]);
  await everythingDelivered();

  expect(get(players[0].state)).toBe("seatDeleted");
  expect(ownNameOf(get(players[0].view))).toBe("Anna");
});

test("the Moderator sends nothing more to a Player whose Seat went to someone else", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const link = await room.join().connect();
  const received: string[] = [];
  link.onMessage((text) => received.push((JSON.parse(text) as { type: string }).type));
  link.send(helloOf("Anna"));
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id);
  const [seat] = get(moderator.game).seats;
  playerOf(room.join(), "Dora");
  await everythingDelivered();

  moderator.admit(get(moderator.arrivals)[0].id, seat.id);
  moderator.act({ type: "moveSeat", seat: seat.id, direction: "clockwise" });
  await everythingDelivered();

  expect(received).toEqual(["seatProof", "view", "chats", "roster", "talks", "seatDeleted"]);
});

test("a Player whose Seat was deleted while away is told so on return", async () => {
  const { room, moderator, playerStorages, players, seatIds } = await seatedTable("Anna", "Ben");
  players[0].close();
  await everythingDelivered();

  moderator.act({ type: "deleteSeat", seat: seatIds[0] });
  const annaAgain = playerOf(room.join(), "Anna", playerStorages[0]);
  await everythingDelivered();

  expect(get(annaAgain.state)).toBe("seatDeleted");
  expect(waitingNames(moderator)).toEqual([]);
});

test("a Player who was away during a new game returns to their Seat in the new game", async () => {
  const { room, moderator, playerStorages, players, seatIds } = await seatedTable("Anna", "Ben");
  const [anna, ben] = players;
  const firstGame = get(anna.view)?.gameNumber;
  anna.note({ seat: seatIds[1], guess: "lantern-thief" });
  ben.note({ seat: seatIds[0], note: "Quiet so far" });
  anna.close();
  await everythingDelivered();

  moderator.act({ type: "newGame" });
  await everythingDelivered();
  expect(get(ben.notes)).toEqual(noNotes);
  expect(playerStorages[0].notes()?.notes.guesses).toEqual({ [seatIds[1]]: "lantern-thief" });
  const annaAgain = playerOf(room.join(), "Anna", playerStorages[0]);
  await everythingDelivered();

  expect(get(annaAgain.view)).toMatchObject({ ownSeat: seatIds[0], gameNumber: firstGame! + 1 });
  expect(get(annaAgain.notes)).toEqual(noNotes);
  expect(playerStorages[0].notes()?.notes).toEqual(noNotes);
});

test("a game kept by an earlier version gains the fields it lacks", () => {
  const storage = emptyGameStorage();
  const earlierGame = { seats: [{ id: "s1", playerName: "Anna" }], rolesShown: false };
  storage.keepGame(earlierGame as unknown as Game);
  const moderator = moderatorOf(inMemoryRoom().host(), storage);
  const opened = get(moderator.game);

  moderator.act({ type: "newGame" });

  expect(opened.chatSettings).toEqual(defaultChatSettings);
  expect(get(moderator.game)).toMatchObject({ gameNumber: 2, everythingRevealed: false });
});

test("a stored game opens on the day it had reached and goes on from there", () => {
  const storage = emptyGameStorage();
  const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];
  const secondDay = {
    gameNumber: 1,
    seatingNumber: 2,
    ...islandPair(),
    seats,
    rolesShown: true,
    everythingRevealed: false,
    phase: { kind: "day", number: 2 },
    nightProgress: [],
    nominations: [{
      day: 2, nominator: "s1", nominee: "s2", state: "entered", votes: [],
      names: { s1: "Anna", s2: "Ben" },
    }],
    voteAttempt: 1,
    history: [],
    chatSettings: defaultChatSettings,
  } as const;
  storage.keepGame(secondDay);

  const moderator = moderatorOf(inMemoryRoom().host(), storage);
  const opened = get(moderator.game);
  moderator.act({ type: "nextPhase" });
  const next = get(moderator.game);

  expect(currentNomination(opened, 0)).toMatchObject({ state: "entered" });
  expect(phaseThatCounts(next)).toEqual({ kind: "night", number: 3 });
  expect(tonightsOrder(next)).not.toEqual([]);
});

test("no True Role, true Team or Role of another Seat reaches a Player", async () => {
  const room = inMemoryRoom();
  // its random numbers are all 0, so that the deal below is always the same
  const moderator = moderatorOf(room.host());
  const link = await room.join().connect();
  const received: string[] = [];
  link.onMessage((text) => received.push(text));
  link.send(helloOf("Anna"));
  const others = ["Ben", "Clara"].map((name) => playerOf(room.join(), name));
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  const [anna, ben, clara] = get(moderator.game).seats.map((seat) => seat.id);

  moderator.act({ type: "chooseGame", ...islandPair() });
  moderator.act({ type: "dealRoles", roles: ["muddled-cooper", "false-pilot", "lantern-thief"] });
  expect(get(moderator.game).seats.map((seat) => seat.trueRole))
    .toEqual(["false-pilot", "lantern-thief", "muddled-cooper"]);
  moderator.act({ type: "changeIdentity", seat: clara, field: "believedRole", value: "tide-reader" });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "changeIdentity", seat: anna, field: "trueRole", value: "kelp-farmer" });
  moderator.act({ type: "changeIdentity", seat: anna, field: "team", value: "islanders" });
  await everythingDelivered();

  const messages = received.map((text) => JSON.parse(text) as { type: string; view: PlayerView });
  const views = messages.filter((message) => message.type === "view").map(({ view }) => view);
  expect(views.at(-1)).toMatchObject({ believedRole: "false-pilot", believedTeam: "wreckers" });
  // the Role Set names every Role; sent once, before the deal, it tells nothing of it
  expect(messages.filter((message) => message.type === "roleSet")).toHaveLength(1);
  const besidesRoleSet = messages.filter((message) => message.type !== "roleSet");
  const secrets = ["lantern-thief", "muddled-cooper", "tide-reader", "kelp-farmer", "islanders"];
  secrets.forEach((secret) => expect(JSON.stringify(besidesRoleSet)).not.toContain(secret));
  expect(get(others[0].view)).toMatchObject({ ownSeat: ben, believedRole: "lantern-thief" });
  expect(get(others[1].view)).toMatchObject({ believedRole: "tide-reader", believedTeam: "islanders" });
});

test("the Moderator ignores a malformed message and still takes a valid one", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const link: PeerLink = await room.join().connect();

  link.send("not json");
  await everythingDelivered();
  expect(waitingNames(moderator)).toEqual([]);

  link.send(helloOf(" Anna "));
  await everythingDelivered();
  expect(waitingNames(moderator)).toEqual(["Anna"]);
});
