// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import type { ChatPartner } from "../chat/chats";
import { readDirectMessage } from "../chat/directMessage";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { inMemoryMedia } from "../media/inMemoryMedia.fixtures";
import type { SeatId } from "../table/game";
import { theModerator } from "../table/person";
import { CHAT_LIMIT } from "./chatControls";
import {
  changedPage, chatOf, deliveryOf, keptChatsOf, linesOf, readAlongOf, setPlayerChats, writeAgain,
  writeTo,
} from "./chatTable.fixtures";
import type { Clock } from "./clock";
import {
  act, admitEveryone, cuttable, tableOf, withEachLink, type Person,
} from "./mediaTable.fixtures";
import type { ModeratorSession } from "./moderatorSession";
import { DELIVERY_LIMIT_MS } from "./playerChats";
import type { ArrivalId } from "./seatLinks";
import { ABSENCE_LIMIT_MS } from "./seatPresences";
import {
  clockOffBy, emptyGameStorage, emptyPlayerStorage, everythingDelivered, fakeClock, intercepted,
  moderatorOf, passing, playerOf, recordingSent, tabsOfOneBrowser,
} from "./sessions.fixtures";
import { seatOf, withheld } from "./talkTable.fixtures";

/** Each message as "text: whether the person is told that the Moderator reads it". */
function flagsOf(person: Person, partner: ChatPartner) {
  return chatOf(person, partner).messages.map(({ text, readAlong }) => `${text}: ${readAlong}`);
}

/**
 * A table where the test knows all that the Players' pages send the Moderator's browser, and can
 * keep back or lose the confirmations that the Players' pages send each other.
 */
async function recordedTable(...names: string[]) {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const gameStorage = emptyGameStorage();
  const host = () => moderatorOf(room.host(), gameStorage, clock, media);
  const moderator = host();
  let confirmations: "pass" | "hold" | "lose" = "pass";
  let held: (() => void)[] = [];
  const direct: string[] = [];
  const network = withEachLink(media, (link) => ({
    ...link,
    onText: (listener) => link.onText((text) => {
      direct.push(text);
      const isConfirmation = readDirectMessage(text)?.type === "taken";
      if (!isConfirmation || confirmations === "pass") listener(text);
      else if (confirmations === "hold") held.push(() => listener(text));
    }),
  }));
  const sent: string[] = [];
  const received: string[] = [];
  const lines = names.map(() => cuttable(room.join()));
  const storages = names.map(() => emptyPlayerStorage());
  const join = (index: number) => {
    const recorded = recordingSent(lines[index].room, sent);
    const line = intercepted(recorded, (message, passOn) => {
      received.push(JSON.stringify(message));
      passOn();
    });
    return playerOf(line, names[index], storages[index], clock, network);
  };
  const players = names.map((_, index) => join(index));
  await everythingDelivered();
  await admitEveryone(moderator);
  const confirm = (next: typeof confirmations) => {
    confirmations = next;
  };
  const letThrough = async () => {
    held.forEach((deliver) => deliver());
    held = [];
    await everythingDelivered();
  };
  const sentToModerator = () => sent.join();
  const sentByModerator = () => received.join();
  const sentDirectly = () => direct.join();
  const batchesSent = () => sent.filter((text) => text.includes('"chatCopies"')).length;
  return {
    room, media, clock, pass: passing(clock), gameStorage, host, moderator, players, lines, join,
    storages, confirm, letThrough, sentToModerator, sentByModerator, sentDirectly, batchesSent,
  };
}

test("while the Moderator reads along, they get what the two Players write to each other", async () => {
  const { moderator, players: [anna, ben] } = await recordedTable("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);

  await writeTo(anna, bensSeat, "I watch the harbour");
  await writeTo(ben, annasSeat, "Then I am your friend");

  expect(readAlongOf(moderator)).toEqual([
    "Anna to Ben: I watch the harbour", "Ben to Anna: Then I am your friend",
  ]);
  const flags = ["I watch the harbour: true", "Then I am your friend: true"];
  expect(flagsOf(anna, bensSeat)).toEqual(flags);
  expect(flagsOf(ben, annasSeat)).toEqual(flags);
});

test("the Moderator is sent no message that the receiver has not confirmed, and it once after that", async () => {
  const { moderator, players: [anna, ben], confirm, sentToModerator, pass } =
    await recordedTable("Anna", "Ben");
  const bensSeat = seatOf(ben);
  confirm("lose");
  await writeTo(anna, bensSeat, "Are you there?");
  await pass(DELIVERY_LIMIT_MS);
  expect(sentToModerator()).not.toContain("Are you there?");

  confirm("pass");
  await writeAgain(anna, bensSeat);

  expect(readAlongOf(moderator)).toEqual(["Anna to Ben: Are you there?"]);
});

test("what was written while the Moderator did not read along never reaches them, however late it arrives once they do", async () => {
  const { moderator, players: [anna, ben], confirm, letThrough, sentToModerator, pass } =
    await recordedTable("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await setPlayerChats(moderator, { readBy: "theTwo" });
  await writeTo(anna, bensSeat, "Arrived before");
  confirm("hold");
  await writeTo(anna, bensSeat, "Confirmed afterwards");
  confirm("lose");
  await writeTo(anna, bensSeat, "Sent again afterwards");

  await setPlayerChats(moderator, { readBy: "moderatorToo" });
  await letThrough();
  confirm("pass");
  await pass(DELIVERY_LIMIT_MS);
  await writeAgain(anna, bensSeat);
  await writeTo(ben, annasSeat, "Now they read");

  expect(readAlongOf(moderator)).toEqual(["Ben to Anna: Now they read"]);
  for (const text of ["Arrived before", "Confirmed afterwards", "Sent again afterwards"]) {
    expect(sentToModerator()).not.toContain(text);
  }
  const flags = [
    "Arrived before: false", "Confirmed afterwards: false", "Sent again afterwards: false",
    "Now they read: true",
  ];
  expect(flagsOf(anna, bensSeat)).toEqual(flags);
  expect(flagsOf(ben, annasSeat).sort()).toEqual([...flags].sort());
});

test("copies stay readable after reading along is turned off, what was written before still reaches the Moderator, and nothing later does", async () => {
  const { moderator, players: [anna, ben], confirm, letThrough, sentToModerator } =
    await recordedTable("Anna", "Ben");
  const bensSeat = seatOf(ben);
  await writeTo(anna, bensSeat, "While they read");
  confirm("hold");
  await writeTo(anna, bensSeat, "Confirmed late");

  await setPlayerChats(moderator, { readBy: "theTwo" });
  confirm("pass");
  await letThrough();
  await writeTo(anna, bensSeat, "Only for you");

  expect(readAlongOf(moderator)).toEqual([
    "Anna to Ben: While they read", "Anna to Ben: Confirmed late",
  ]);
  expect(sentToModerator()).not.toContain("Only for you");
  expect(get(anna.chats).readAlong).toEqual([]);
});

/** Writes more than the limit of messages allows at once, and returns the texts. */
async function writeMany(
  person: Person, partner: ChatPartner, count: number, pass: (time: number) => Promise<void>,
) {
  const texts = Array.from({ length: count }, (_, index) => `message ${index + 1}`);
  for (const [index, text] of texts.entries()) {
    if (index % CHAT_LIMIT.uses === 0) await pass(CHAT_LIMIT.milliseconds);
    await writeTo(person, partner, text);
  }
  return texts;
}

test("copies written while the Moderator is offline are kept over a reload, and all of them reach them once on their return", async () => {
  const { moderator, players: [anna, ben], host, join, storages, pass, batchesSent } =
    await recordedTable("Anna", "Ben");
  const bensSeat = seatOf(ben);
  expect(chatOf(anna, bensSeat)).toMatchObject({ readAlong: true, copiesWait: false });
  moderator.close();
  await everythingDelivered();
  expect(chatOf(anna, bensSeat)).toMatchObject({ readAlong: true, copiesWait: true });

  const texts = await writeMany(anna, bensSeat, 3 * CHAT_LIMIT.uses, pass);
  expect(batchesSent()).toBe(0);
  anna.close();
  await everythingDelivered();
  const returned = host();
  await everythingDelivered();
  const annaAgain = join(0);
  await everythingDelivered();

  const lines = texts.map((text) => `Anna to Ben: ${text}`);
  expect(readAlongOf(returned)).toEqual(lines);
  expect(batchesSent()).toBe(1);
  expect(chatOf(annaAgain, bensSeat).copiesWait).toBe(false);
  expect(keptChatsOf(storages[0])!.messages.filter(({ copyDue }) => copyDue)).toEqual([]);
  returned.close();
  await everythingDelivered();
  const later = host();
  await everythingDelivered();
  expect(batchesSent()).toBe(1);
  expect(readAlongOf(later)).toEqual(lines);
});

test("after an absence of the Moderator, the copies of both stand in the order in which the messages were confirmed", async () => {
  const { moderator, players: [anna, ben], host, pass, sentDirectly, sentByModerator } =
    await recordedTable("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  moderator.close();
  await everythingDelivered();
  await writeTo(anna, bensSeat, "Are you awake?");
  await pass(1_000);
  await writeTo(ben, annasSeat, "I am");
  await pass(1_000);
  await writeTo(anna, bensSeat, "Then listen");

  const returned = host();
  await everythingDelivered();

  expect(readAlongOf(returned)).toEqual([
    "Anna to Ben: Are you awake?", "Ben to Anna: I am", "Anna to Ben: Then listen",
  ]);
  // nothing but the copy tells another browser when a message was confirmed
  expect(sentDirectly()).not.toMatch(/confirmedAt|"age"/);
  expect(sentByModerator()).not.toMatch(/confirmedAt|"age"/);
});

test("the copies stand in the order of the confirmations also after the Moderator's computer has slept", async () => {
  const { room, media, clock, gameStorage, players: [anna, ben], moderator, pass } =
    await recordedTable("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await pass(1_000);
  await writeTo(ben, annasSeat, "Good night");
  moderator.close();
  await pass(60_000);
  await writeTo(anna, bensSeat, "Are you awake?");
  await pass(60_000);
  await writeTo(ben, annasSeat, "I am");
  await pass(60_000);
  await writeTo(anna, bensSeat, "Then listen");

  const afterSleep: Clock = { ...clock, steadyNow: () => clock.steadyNow() - 180_000 };
  const returned = moderatorOf(room.host(), gameStorage, afterSleep, media);
  await everythingDelivered();

  expect(readAlongOf(returned)).toEqual([
    "Ben to Anna: Good night", "Anna to Ben: Are you awake?", "Ben to Anna: I am",
    "Anna to Ben: Then listen",
  ]);
});

test("the copies stand in the order of the confirmations, however wrong the clocks of the two computers are", async () => {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock, media);
  const [anna, ben] = [["Anna", 60_000] as const, ["Ben", 0.5] as const].map(([name, ahead]) => {
    const own = clockOffBy(clock, () => ahead);
    return playerOf(room.join(), name, emptyPlayerStorage(), own, media);
  });
  await everythingDelivered();
  await admitEveryone(moderator);
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  const pass = passing(clock);

  await writeTo(anna, bensSeat, "Are you awake?");
  await pass(1_000);
  await writeTo(ben, annasSeat, "I am");

  expect(readAlongOf(moderator)).toEqual(["Anna to Ben: Are you awake?", "Ben to Anna: I am"]);
});

test("copies take nothing from what a Player may write to the table and the Moderator", async () => {
  const { moderator, players: [anna, ben] } = await recordedTable("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  for (let index = 0; index < CHAT_LIMIT.uses; index += 1) {
    await writeTo(anna, bensSeat, `message ${index}`);
  }

  await writeTo(anna, theModerator, "May I ask?");

  expect(linesOf(moderator, annasSeat)).toEqual(["Anna: May I ask?"]);
  expect(readAlongOf(moderator)).toHaveLength(CHAT_LIMIT.uses);
});

test("a batch of copies that the Moderator's browser refuses for the limit of messages is sent again", async () => {
  const { moderator, players: [anna, ben, clara], pass, batchesSent } =
    await recordedTable("Anna", "Ben", "Clara");
  const [bensSeat, clarasSeat] = [ben, clara].map(seatOf);
  for (let index = 0; index < CHAT_LIMIT.uses; index += 1) {
    await writeTo(anna, bensSeat, `message ${index}`);
  }

  await writeTo(anna, clarasSeat, "Do they see this?");
  await writeTo(anna, clarasSeat, "And this?");
  expect(readAlongOf(moderator)).toHaveLength(CHAT_LIMIT.uses);
  expect(batchesSent()).toBe(CHAT_LIMIT.uses + 1);

  await pass(CHAT_LIMIT.milliseconds);
  expect(readAlongOf(moderator).slice(CHAT_LIMIT.uses)).toEqual([
    "Anna to Clara: Do they see this?", "Anna to Clara: And this?",
  ]);
});

type SeatChange = (moderator: ModeratorSession, seat: SeatId, arrival: ArrivalId) => void;

test.each<[string, SeatChange]>([
  ["a new game has begun", (moderator) => moderator.act({ type: "newGame" })],
  ["the other Seat went to another person", (moderator, seat, arrival) =>
    moderator.admit(arrival, seat)],
  ["the other Seat was deleted", (moderator, seat) =>
    moderator.act({ type: "deleteSeat", seat })],
])("copies that were kept are not sent once %s", async (_, change) => {
  const { room, clock, media, moderator, players: [anna, ben, clara], lines, sentToModerator } =
    await recordedTable("Anna", "Ben", "Clara");
  const [bensSeat, clarasSeat] = [ben, clara].map(seatOf);
  lines[0].cut();
  await everythingDelivered();
  await writeTo(anna, bensSeat, "For Ben only");
  await writeTo(anna, clarasSeat, "For Clara");
  playerOf(room.join(), "Dora", emptyPlayerStorage(), clock, media);
  await everythingDelivered();

  change(moderator, bensSeat, get(moderator.arrivals)[0].id);
  await everythingDelivered();
  lines[0].letThrough();
  await everythingDelivered();

  const isNewGame = get(moderator.game).gameNumber > 1;
  expect(readAlongOf(moderator)).toEqual(isNewGame ? [] : ["Anna to Clara: For Clara"]);
  expect(sentToModerator()).not.toContain("For Ben only");
  expect(sentToModerator().includes("For Clara")).toBe(!isNewGame);
});

test("copies of what two Players write before they hear of a new game are not taken", async () => {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock, media);
  const lines = ["Anna", "Ben"].map(() => withheld(room.join(), "view"));
  const [anna, ben] = ["Anna", "Ben"].map((name, index) =>
    playerOf(lines[index].room, name, emptyPlayerStorage(), clock, media));
  await everythingDelivered();
  await admitEveryone(moderator);
  const bensSeat = seatOf(ben);
  lines.forEach((line) => line.hold());
  await act(moderator, { type: "newGame" });

  await writeTo(anna, bensSeat, "Of the last game");

  expect(deliveryOf(anna, bensSeat)).toEqual(["Of the last game: arrived"]);
  expect(get(moderator.chats).readAlong).toEqual([]);
});

test("copies of another game, or of one to a person who has left their Seat, are not taken and not asked for again", async () => {
  const table = await tableOf("Ben");
  const { room, moderator, players: [ben] } = table;
  const bensSeat = seatOf(ben);
  const { received, say } = await changedPage(table, "Clara");
  await admitEveryone(moderator);
  const newcomer = playerOf(room.join(), "Dora", emptyPlayerStorage(), table.clock, table.media);
  ben.close();
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id, bensSeat);
  await everythingDelivered();
  expect(seatOf(newcomer)).toBe(bensSeat);
  const { gameNumber } = get(moderator.game);
  const copyTo = (handOvers: number) => {
    const text = `to hand-over ${handOvers}`;
    return { id: crypto.randomUUID(), to: bensSeat, handOvers, text, age: 0 };
  };
  const [toBen, toDora, ofTheGameBefore] = [copyTo(0), copyTo(1), copyTo(1)];

  await say({ type: "chatCopies", gameNumber, messages: [toBen, toDora] });
  await say({ type: "chatCopies", gameNumber: gameNumber - 1, messages: [ofTheGameBefore] });

  expect(readAlongOf(moderator)).toEqual(["Clara to Dora: to hand-over 1"]);
  const taken = received.filter((message) => message.type === "chatCopiesTaken");
  expect(taken.map(({ ids }) => ids)).toEqual([[toBen.id, toDora.id], [ofTheGameBefore.id]]);
});

test("the Moderator keeps the copies over a reload, apart from their own Chats, and sends them to no page", async () => {
  const { moderator, players: [anna, ben], host, sentByModerator } =
    await recordedTable("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await writeTo(anna, theModerator, "May I ask?");
  await writeTo(anna, bensSeat, "I watch the harbour");

  moderator.markRead(annasSeat);
  expect(chatOf(moderator, annasSeat).unread).toBe(0);
  expect(chatOf(moderator, annasSeat).readAlong).toBeUndefined();
  expect(linesOf(moderator, annasSeat)).toEqual(["Anna: May I ask?"]);
  expect(linesOf(moderator, bensSeat)).toEqual([]);
  moderator.close();
  await everythingDelivered();
  const returned = host();
  await everythingDelivered();

  expect(readAlongOf(returned)).toEqual(["Anna to Ben: I watch the harbour"]);
  expect(chatOf(returned, annasSeat).unread).toBe(0);
  expect(sentByModerator()).toContain("May I ask?");
  expect(sentByModerator()).not.toContain("I watch the harbour");
});

test.each<[string, SeatChange, string[]]>([
  ["a new game begins", (moderator) => moderator.act({ type: "newGame" }), []],
  ["a Seat goes to another person", (moderator, seat, arrival) => moderator.admit(arrival, seat),
    ["Anna to Clara: For Clara"]],
  ["a Seat is deleted", (moderator, seat) => moderator.act({ type: "deleteSeat", seat }),
    ["Anna to Clara: For Clara"]],
])("the Moderator's copies go when %s, for good", async (_, change, left) => {
  const { room, clock, media, moderator, players: [anna, ben, clara], gameStorage, host } =
    await recordedTable("Anna", "Ben", "Clara");
  const [bensSeat, clarasSeat] = [ben, clara].map(seatOf);
  await writeTo(anna, bensSeat, "For Ben only");
  await writeTo(anna, clarasSeat, "For Clara");
  playerOf(room.join(), "Dora", emptyPlayerStorage(), clock, media);
  await everythingDelivered();

  change(moderator, bensSeat, get(moderator.arrivals)[0].id);
  await everythingDelivered();

  expect(readAlongOf(moderator)).toEqual(left);
  expect(JSON.stringify(gameStorage.chats())).not.toContain("For Ben only");
  moderator.close();
  await everythingDelivered();
  expect(readAlongOf(host())).toEqual(left);
});

test.each([
  ["both tabs stay open", false],
  ["the tab that took part is closed", true],
])("of two tabs of one Seat, one delivers the copies on the Moderator's return, when %s", async (_, isClosed) => {
  const { room, clock, media, moderator, players: [ben], host, pass } = await tableOf("Ben");
  const openTab = tabsOfOneBrowser();
  const sent: string[] = [];
  const openAnna = async () => {
    const line = recordingSent(room.join(), sent);
    const tab = playerOf(line, "Anna", openTab(), clock, media);
    await everythingDelivered();
    return tab;
  };
  await openAnna();
  await admitEveryone(moderator);
  await pass(1);
  const second = await openAnna();
  moderator.close();
  await everythingDelivered();
  await writeTo(second, seatOf(ben), "From the second tab");
  if (isClosed) second.close();

  const returned = host();
  await pass(ABSENCE_LIMIT_MS);

  expect(readAlongOf(returned)).toEqual(["Anna to Ben: From the second tab"]);
  expect(sent.filter((text) => text.includes('"chatCopies"'))).toHaveLength(1);
});
