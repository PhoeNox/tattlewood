// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { act, admitEveryone, cuttable, tableOf, type Person } from "./mediaTable.fixtures";
import { writeMessage, type ModeratorMessage, type PlayerMessage } from "./messages";
import { CHAT_LIMIT } from "./roomChats";
import {
  beginFirstDay, emptyPlayerStorage, everythingDelivered, helloOf, playerOf,
} from "./sessions.fixtures";
import { beginTalk } from "./talkTable.fixtures";

async function write(person: Person, ...texts: string[]) {
  texts.forEach((text) => person.write("table", text));
  await everythingDelivered();
}

function publicChatOf(person: Person) {
  const [chat] = get(person.chats).own;
  return chat;
}

/** Each message as "sender: text", the Moderator's without a name. */
function linesOf(person: Person) {
  return publicChatOf(person).messages.map(({ senderName, text }) => `${senderName ?? ""}: ${text}`);
}

/** The browser of a Player that says and hears whatever the test wants. */
async function changedPage({ room }: Awaited<ReturnType<typeof tableOf>>, name: string) {
  const link = await room.join().connect();
  const received: ModeratorMessage[] = [];
  link.onMessage((text) => received.push(JSON.parse(text) as ModeratorMessage));
  link.send(helloOf(name));
  await everythingDelivered();
  const say = async (message: PlayerMessage) => {
    const text = writeMessage(message);
    link.send(text);
    await everythingDelivered();
  };
  return { received, say };
}

test("everyone with a Seat and the Moderator write to the whole table, dead ones and those in a Private Talk too", async () => {
  const { moderator, players: [anna, ben] } = await tableOf("Anna", "Ben");
  beginFirstDay(moderator);
  const [annasSeat] = get(moderator.game).seats;
  await act(moderator, { type: "changeLife", seat: annasSeat.id, life: "dead" });
  await beginTalk(moderator, ben);

  await write(anna, "Who was awake?");
  await write(ben, "Not me");
  await write(moderator, "It is noon");

  const phase = { kind: "day", number: 1 };
  for (const person of [moderator, anna, ben]) {
    expect(linesOf(person)).toEqual(["Anna: Who was awake?", "Ben: Not me", ": It is noon"]);
    expect(publicChatOf(person).messages[0]).toMatchObject({ from: annasSeat.id, phase });
    expect(publicChatOf(person).lock).toBeUndefined();
  }
});

test("whoever waits for a Seat is sent nothing and cannot write, and gets all messages once after the first view", async () => {
  const table = await tableOf("Anna");
  const { moderator, players: [anna] } = table;
  await write(anna, "Before");
  const { received, say } = await changedPage(table, "Dora");
  await say({ type: "chat", id: crypto.randomUUID(), to: "table", text: "Let me in" });
  await write(anna, "Meanwhile");
  expect(received).toEqual([]);

  await admitEveryone(moderator);
  await act(moderator, { type: "revealEverything" });
  await write(anna, "Welcome");

  const types = received.map(({ type }) => type);
  expect(types.indexOf("chats")).toBe(types.indexOf("view") + 1);
  const told = received.filter((message) => message.type === "chats");
  expect(told.map(({ messages }) => messages.map(({ text }) => text))).toEqual([
    ["Before", "Meanwhile"],
  ]);
  const later = received.filter((message) => message.type === "chat");
  expect(later.map(({ message }) => message.text)).toEqual(["Welcome"]);
});

test("the messages survive a reload of every page, and a Player who returns gets those they missed", async () => {
  const { moderator, players: [anna, ben], storages, host, join } = await tableOf("Anna", "Ben");
  await write(anna, "First");
  ben.close();
  await write(anna, "Second");
  moderator.close();
  await everythingDelivered();
  anna.close();

  const returned = host();
  const annaAgain = join("Anna", storages[0]);
  const benAgain = join("Ben", storages[1]);
  await everythingDelivered();
  await write(benAgain, "Third");

  for (const person of [returned, annaAgain, benAgain]) {
    expect(linesOf(person)).toEqual(["Anna: First", "Anna: Second", "Ben: Third"]);
  }
});

test.each([
  ["a new game begins", { type: "newGame" }],
  ["a game is chosen", { type: "chooseGame", ...islandPair() }],
] as const)("when %s, the Chat is empty everywhere, also on a page that was offline then", async (_, action) => {
  const { room, media, clock, moderator, players: [anna], gameStorage, host } =
    await tableOf("Anna");
  const line = cuttable(room.join());
  const ben = playerOf(line.room, "Ben", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  await write(anna, "Of the last game");
  line.cut();
  await everythingDelivered();

  await act(moderator, action);

  expect(linesOf(moderator)).toEqual([]);
  expect(linesOf(anna)).toEqual([]);
  expect(gameStorage.chats()?.messages).toEqual([]);
  expect(linesOf(ben)).toEqual(["Anna: Of the last game"]);
  line.letThrough();
  await everythingDelivered();
  expect(linesOf(ben)).toEqual([]);
  moderator.close();
  expect(linesOf(host())).toEqual([]);
});

test("messages of whoever lost their Seat stay with the name they had, also for the new person on it", async () => {
  const { moderator, players: [anna, ben], join } = await tableOf("Anna", "Ben");
  const [annasSeat, bensSeat] = get(moderator.game).seats.map(({ id }) => id);
  await write(anna, "I have to go");
  await write(ben, "So do I");

  const dora = join("Dora");
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id, annasSeat);
  await act(moderator, { type: "deleteSeat", seat: bensSeat });
  await write(dora, "Hello");

  const lines = ["Anna: I have to go", "Ben: So do I", "Dora: Hello"];
  expect(linesOf(moderator)).toEqual(lines);
  expect(linesOf(dora)).toEqual(lines);
  expect(get(anna.chats).own).toEqual([]);
});

test("by night the Chat is locked, also for a changed page, until a winner is entered", async () => {
  const table = await tableOf("Anna");
  const { moderator, players: [anna] } = table;
  const { say } = await changedPage(table, "Dora");
  await admitEveryone(moderator);
  beginFirstDay(moderator);
  await write(anna, "Good night");
  await act(moderator, { type: "nextPhase" });

  await say({ type: "chat", id: crypto.randomUUID(), to: "table", text: "Psst" });
  await write(moderator, "Sleep well");

  for (const person of [moderator, anna]) {
    expect(publicChatOf(person).lock).toBe("night");
    expect(linesOf(person)).toEqual(["Anna: Good night"]);
  }

  await act(moderator, { type: "chooseWinner", team: "islanders" });
  await write(anna, "Well played");

  expect(publicChatOf(moderator).lock).toBeUndefined();
  expect(publicChatOf(anna).lock).toBeUndefined();
  expect(linesOf(moderator)).toEqual(["Anna: Good night", "Anna: Well played"]);
});

test("while the Moderator is offline the Chat can be read but not written, and nothing is queued", async () => {
  const { moderator, players: [anna], host } = await tableOf("Anna");
  await write(anna, "Still there?");
  moderator.close();
  await everythingDelivered();

  expect(publicChatOf(anna).lock).toBe("moderatorOffline");
  await write(anna, "Hello?");
  const returned = host();
  await everythingDelivered();

  expect(publicChatOf(anna).lock).toBeUndefined();
  expect(linesOf(anna)).toEqual(["Anna: Still there?"]);
  expect(linesOf(returned)).toEqual(["Anna: Still there?"]);
});

test("a Seat can send 10 messages in 10 seconds over all its pages, and the others are not held back by it", async () => {
  expect(CHAT_LIMIT).toEqual({ uses: 10, milliseconds: 10_000 });
  const { moderator, players: [anna, ben], storages, join, pass } = await tableOf("Anna", "Ben");
  const annasOtherTab = join("Anna", storages[0]);
  await everythingDelivered();
  const texts = Array.from({ length: 10 }, (_, index) => `message ${index}`);

  await write(anna, ...texts);
  await write(annasOtherTab, "too many");
  await write(ben, "Slowly");
  await pass(CHAT_LIMIT.milliseconds);
  await write(annasOtherTab, "Sorry");

  const expected = [...texts.map((text) => `Anna: ${text}`), "Ben: Slowly", "Anna: Sorry"];
  expect(linesOf(moderator)).toEqual(expected);
  expect(linesOf(anna)).toEqual(expected);
});
