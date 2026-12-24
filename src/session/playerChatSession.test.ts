// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { readDirectMessage, writeDirectMessage, type DirectMessage } from "../chat/directMessage";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { PeerLink } from "../connection/room";
import { inMemoryMedia, type InMemoryNetwork } from "../media/inMemoryMedia.fixtures";
import { ATTEMPT_LIMIT_MS, RETRY_PAUSE_MS } from "../media/steadyLink";
import type { SeatId } from "../table/game";
import { theModerator } from "../table/person";
import { CHAT_LIMIT } from "./chatControls";
import {
  chatOf, deliveryOf, keptChatsOf, linesOf, publicChatOf, setPlayerChats, write, writeAgain,
  writeTo,
} from "./chatTable.fixtures";
import {
  act, admitEveryone, cuttable, tableOf, withEachLink, withLinksOf, type Person,
} from "./mediaTable.fixtures";
import { writeMessage, type PlayerMessage } from "./messages";
import type { ModeratorSession } from "./moderatorSession";
import { DELIVERY_LIMIT_MS } from "./playerChats";
import type { ArrivalId } from "./seatLinks";
import { ABSENCE_LIMIT_MS } from "./seatPresences";
import {
  beginFirstDay, emptyGameStorage, emptyPlayerStorage, everythingDelivered, fakeClock, intercepted,
  moderatorName, moderatorOf, passing, playerOf, recordingSent, tabsOfOneBrowser,
} from "./sessions.fixtures";
import { beginTalk, seatOf, withheld } from "./talkTable.fixtures";

/** A network of which the test knows every text that arrives at a person over a direct link. */
function overheard(media: InMemoryNetwork) {
  const heard = new Map<string, string[]>();
  const heardBy = (person: string) => heard.get(person) ?? [];
  const adaptersOf: InMemoryNetwork["adaptersOf"] = (person) => {
    const texts = heardBy(person);
    heard.set(person, texts);
    const listening = withEachLink(media, (link) => ({
      ...link,
      onText: (listener) => link.onText((text) => {
        texts.push(text);
        listener(text);
      }),
    }));
    return listening.adaptersOf(person);
  };
  return { network: { adaptersOf }, heardBy };
}

/** A table where the test knows all that arrives at the Moderator's browser and at each Player's. */
async function overheardTable(...names: string[]) {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const { network, heardBy } = overheard(media);
  const gameStorage = emptyGameStorage();
  const toModerator: string[] = [];
  const fromModerator = names.map((): string[] => []);
  const moderator = moderatorOf(room.host(), gameStorage, clock, network);
  const players = names.map((name, index) => {
    const recorded = recordingSent(room.join(), toModerator);
    const line = intercepted(recorded, (message, passOn) => {
      fromModerator[index].push(JSON.stringify(message));
      passOn();
    });
    return playerOf(line, name, emptyPlayerStorage(), clock, network);
  });
  await everythingDelivered();
  await admitEveryone(moderator);
  const forget = () => [toModerator, ...fromModerator, ...[moderatorName, ...names].map(heardBy)]
    .forEach((texts) => (texts.length = 0));
  return {
    room, media, network, clock, pass: passing(clock), gameStorage, moderator, players,
    toModerator, fromModerator, heardBy, forget,
  };
}

test("two Players write to each other directly, and nobody else is sent any sign of it, the Moderator least of all", async () => {
  const { moderator, players: [anna, ben, clara], gameStorage, toModerator, fromModerator,
    heardBy, forget, pass } = await overheardTable("Anna", "Ben", "Clara");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await setPlayerChats(moderator, { readBy: "theTwo" });
  const chatsBefore = JSON.stringify([get(moderator.chats), gameStorage.chats()]);
  forget();

  await writeTo(anna, bensSeat, "I watch the harbour");
  await writeTo(ben, annasSeat, "Then I am your friend");
  anna.markRead(bensSeat);
  await pass(60_000);

  const lines = ["Anna: I watch the harbour", "Ben: Then I am your friend"];
  expect(linesOf(anna, bensSeat)).toEqual(lines);
  expect(linesOf(ben, annasSeat)).toEqual(lines);
  expect(chatOf(anna, bensSeat).messages.map(({ delivery }) => delivery)).toEqual([
    undefined, undefined,
  ]);
  expect(toModerator).toEqual([]);
  expect(fromModerator).toEqual([[], [], []]);
  expect(heardBy(moderatorName)).toEqual([]);
  expect(heardBy("Clara")).toEqual([]);
  expect(JSON.stringify([get(moderator.chats), gameStorage.chats()])).toBe(chatsBefore);
  expect(get(clara.chats).own.flatMap(({ messages }) => messages)).toEqual([]);
});

const secret = "I watch the harbour";

/** Anna and Ben have written to each other, and Dora waits for a Seat. */
async function tableWithSecret(bensLine = (room: ReturnType<typeof inMemoryRoom>) => room.join()) {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const { network, heardBy } = overheard(media);
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock, network);
  const bensStorage = emptyPlayerStorage();
  const anna = playerOf(room.join(), "Anna", emptyPlayerStorage(), clock, network);
  const ben = playerOf(bensLine(room), "Ben", bensStorage, clock, network);
  await everythingDelivered();
  await admitEveryone(moderator);
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await writeTo(anna, bensSeat, secret);
  await writeTo(ben, annasSeat, "Then watch well");
  ben.markRead(annasSeat);
  const fromModerator: string[] = [];
  const line = intercepted(room.join(), (message, passOn) => {
    fromModerator.push(JSON.stringify(message));
    passOn();
  });
  const dora = playerOf(line, "Dora", emptyPlayerStorage(), clock, network);
  await everythingDelivered();
  const giveAnnasSeatToDora = () => moderator.admit(get(moderator.arrivals)[0].id, annasSeat);
  const sentToDora = () => [...heardBy("Dora"), ...fromModerator].join();
  return {
    room, media, clock, pass: passing(clock), moderator, anna, ben, bensStorage, dora, annasSeat,
    bensSeat, giveAnnasSeatToDora, sentToDora,
  };
}

test("whoever takes over a Seat is sent nothing of its Player Chats, which vanish at the others", async () => {
  const { anna, ben, bensStorage, dora, annasSeat, bensSeat, giveAnnasSeatToDora, sentToDora,
    pass } = await tableWithSecret();
  // still under way at the hand-over, so that it fails afterwards
  ben.write(annasSeat, "Only for you");

  giveAnnasSeatToDora();
  await pass(DELIVERY_LIMIT_MS);

  expect(linesOf(ben, annasSeat)).toEqual([]);
  expect(chatOf(ben, annasSeat)).toMatchObject({ unread: 0, lock: undefined });
  expect(linesOf(dora, bensSeat)).toEqual([]);
  expect(get(anna.chats).own).toEqual([]);
  await writeTo(ben, annasSeat, "Welcome");
  await writeTo(dora, bensSeat, "Thank you");
  const lines = ["Ben: Welcome", "Dora: Thank you"];
  expect(linesOf(ben, annasSeat)).toEqual(lines);
  expect(linesOf(dora, bensSeat)).toEqual(lines);
  expect(keptChatsOf(bensStorage)?.messages.map(({ text }) => text)).toEqual(["Welcome", "Thank you"]);
  expect(sentToDora()).toContain("Welcome");
  for (const text of [secret, "Then watch well", "Only for you"]) {
    expect(sentToDora()).not.toContain(text);
  }
});

test("while a page has not heard of a hand-over, it sends the new person nothing and takes nothing from them, although it is connected with them", async () => {
  let line: ReturnType<typeof withheld>;
  const { ben, dora, annasSeat, bensSeat, giveAnnasSeatToDora, sentToDora, pass, moderator } =
    await tableWithSecret((room) => (line = withheld(room.join(), "view")).room);
  line!.hold();
  giveAnnasSeatToDora();
  await everythingDelivered();
  const connectionToDora = get(ben.mesh.others).find(({ presence }) => presence.seat === annasSeat);
  expect(connectionToDora?.connection).toBe("connected");
  expect(chatOf(ben, annasSeat).lock).toBe("noDirectConnection");

  await writeTo(ben, annasSeat, "Only for you");
  await writeTo(dora, bensSeat, "Too early");

  expect(sentToDora()).not.toContain("Only for you");
  expect(linesOf(ben, annasSeat)).toEqual([`Anna: ${secret}`, "Ben: Then watch well"]);
  await line!.letThrough();
  expect(linesOf(ben, annasSeat)).toEqual([]);
  await pass(DELIVERY_LIMIT_MS);
  expect(deliveryOf(dora, bensSeat)).toEqual(["Too early: failed"]);
  await writeTo(ben, annasSeat, "Welcome");
  expect(linesOf(dora, bensSeat).at(-1)).toBe("Ben: Welcome");
  expect(sentToDora()).not.toContain(secret);
  expect(get(moderator.chats).own.flatMap(({ messages }) => messages)).toEqual([]);
});

test.each([
  ["went to another person", "Welcome"],
  ["was deleted", undefined],
])("at a page that was offline when a Seat %s, its Player Chat is gone on the return", async (_, welcome) => {
  let line: ReturnType<typeof cuttable>;
  const { ben, bensStorage, annasSeat, dora, giveAnnasSeatToDora, sentToDora, moderator } =
    await tableWithSecret((room) => (line = cuttable(room.join())).room);
  line!.cut();
  await everythingDelivered();

  if (welcome === undefined) await act(moderator, { type: "deleteSeat", seat: annasSeat });
  else giveAnnasSeatToDora();
  await everythingDelivered();
  // Anna's own page is gone, but the one of Ben does not know why
  await writeTo(ben, annasSeat, "Still there?");
  line!.letThrough();
  await everythingDelivered();

  expect(keptChatsOf(bensStorage)).toMatchObject({ messages: [], lastRead: {} });
  const chat = get(ben.chats).own.find(({ partner }) => partner === annasSeat);
  if (welcome === undefined) {
    expect(chat).toBeUndefined();
  } else {
    expect(chat?.messages).toEqual([]);
    await writeTo(ben, annasSeat, welcome);
    expect(linesOf(dora, seatOf(ben))).toEqual(["Ben: Welcome"]);
  }
  expect(sentToDora()).not.toContain("Still there?");
  expect(sentToDora()).not.toContain(secret);
});

test("a new game empties the Player Chats, also at a page that was offline then, and people on Seats handed over before still reach each other", async () => {
  let line: ReturnType<typeof cuttable>;
  const { ben, bensStorage, annasSeat, bensSeat, dora, giveAnnasSeatToDora, moderator } =
    await tableWithSecret((room) => (line = cuttable(room.join())).room);
  giveAnnasSeatToDora();
  await everythingDelivered();
  await writeTo(ben, annasSeat, "Of the last game");
  line!.cut();
  await everythingDelivered();

  await act(moderator, { type: "newGame" });
  expect(linesOf(dora, bensSeat)).toEqual([]);
  line!.letThrough();
  await everythingDelivered();

  expect(linesOf(ben, annasSeat)).toEqual([]);
  expect(keptChatsOf(bensStorage)?.messages).toEqual([]);
  await writeTo(dora, bensSeat, "Again?");
  expect(linesOf(ben, annasSeat)).toEqual(["Dora: Again?"]);
});

/** Clara's browser says whatever the test wants to all it is connected with. */
async function tableWithChangedClara() {
  const table = await tableOf("Anna", "Ben");
  const { room, clock, media, moderator, players: [anna, ben] } = table;
  const { links, network } = withLinksOf(media);
  const joined = room.join();
  let toModerator: PeerLink;
  const connect = async () => (toModerator = await joined.connect());
  const clara = playerOf({ ...joined, connect }, "Clara", emptyPlayerStorage(), clock, network);
  await everythingDelivered();
  await admitEveryone(moderator);
  const tell = async (message: PlayerMessage) => {
    const written = writeMessage(message);
    toModerator.send(written);
    await everythingDelivered();
  };
  const sendToAll = async (message: DirectMessage) => {
    const written = writeDirectMessage(message);
    links.filter(({ state }) => get(state) === "connected")
      .forEach((link) => link.sendText(written));
    await everythingDelivered();
  };
  const say = (text: string, id: string = crypto.randomUUID()) => {
    const { gameNumber } = get(moderator.game);
    return sendToAll({ type: "message", id, gameNumber, text, readAlong: false });
  };
  const confirm = (id: string) => sendToAll({ type: "taken", id });
  const heard = (person: Person) => linesOf(person, seatOf(clara));
  return { ...table, anna, ben, clara, say, confirm, tell, heard };
}

test("the receiving page itself refuses what the settings, the night or the order of the Seats do not allow", async () => {
  const { moderator, anna, ben, say, heard, join } = await tableWithChangedClara();
  const dora = join("Dora");
  await everythingDelivered();
  await admitEveryone(moderator);
  beginFirstDay(moderator);
  await setPlayerChats(moderator, { between: "nobody", open: "byDay" });
  await say("while off");
  // in the circle of Anna, Ben, Clara and Dora
  await setPlayerChats(moderator, { between: "neighbours" });
  await say("to Neighbours");
  await setPlayerChats(moderator, { between: "everyone" });
  await act(moderator, { type: "nextPhase" });
  await say("by night");
  await setPlayerChats(moderator, { open: "always" });
  await say("by night, allowed");

  expect(heard(anna)).toEqual(["Clara: by night, allowed"]);
  expect(heard(ben)).toEqual(["Clara: to Neighbours", "Clara: by night, allowed"]);
  expect(heard(dora)).toEqual(heard(ben));
  expect(chatOf(anna, seatOf(ben)).messages).toEqual([]);
  expect(get(moderator.chats).own.flatMap(({ messages }) => messages)).toEqual([]);
});

test("the receiving page takes 10 messages in 10 seconds from each Seat, whichever they are", async () => {
  const { anna, ben, say, heard, pass } = await tableWithChangedClara();
  for (let index = 0; index < CHAT_LIMIT.uses; index += 1) await say(`message ${index}`);

  await say("too many");
  await writeTo(anna, seatOf(ben), "Slowly");
  expect(heard(ben)).toHaveLength(CHAT_LIMIT.uses);
  expect(heard(ben)).not.toContain("Clara: too many");
  expect(linesOf(ben, seatOf(anna))).toEqual(["Anna: Slowly"]);

  await pass(CHAT_LIMIT.milliseconds);
  await say("Sorry");
  expect(heard(ben).at(-1)).toBe("Clara: Sorry");
});

test("a known id changes no message, neither one of another Chat nor by another text", async () => {
  const { anna, ben, say, heard } = await tableWithChangedClara();
  await writeTo(anna, seatOf(ben), "I am Anna");
  await write(anna, "Good morning");
  const annasIds = [chatOf(ben, seatOf(anna)), publicChatOf(ben)].map(
    ({ messages: [{ id }] }) => id,
  );
  const own = crypto.randomUUID();

  for (const id of annasIds) await say("I am Clara", id);
  await say("First", own);
  await say("Second", own);

  expect(heard(ben)).toEqual(["Clara: I am Clara", "Clara: I am Clara", "Clara: First"]);
  expect(linesOf(ben, seatOf(anna))).toEqual(["Anna: I am Anna"]);
  expect(linesOf(ben)).toEqual(["Anna: Good morning"]);
});

test("only the Player a message is for can confirm it", async () => {
  const { media, anna, ben, confirm } = await tableWithChangedClara();
  anna.write(seatOf(ben), "Lost");
  media.breakLinksBetween("Anna", "Ben");
  const [{ id }] = chatOf(anna, seatOf(ben)).messages;

  await confirm(id);

  expect(deliveryOf(anna, seatOf(ben))).toEqual(["Lost: underWay"]);
});

test("nobody can write directly in the name of the Moderator, and their page takes no direct message", async () => {
  const room = inMemoryRoom();
  const { links, network } = withLinksOf(inMemoryMedia());
  const moderator = moderatorOf(room.host(), emptyGameStorage(), fakeClock(), network);
  const anna = playerOf(room.join(), "Anna", emptyPlayerStorage(), fakeClock(), network);
  await everythingDelivered();
  await admitEveryone(moderator);

  const id = crypto.randomUUID();
  const written = writeDirectMessage({
    type: "message", id, gameNumber: 1, text: "Psst", readAlong: false,
  });
  links.forEach((link) => link.sendText(written));
  await everythingDelivered();

  expect(linesOf(anna, theModerator)).toEqual([]);
  expect(linesOf(moderator, seatOf(anna))).toEqual([]);
});

/** Anna's page is sent no confirmation of what she writes to Ben, until the test says so. */
async function tableWithLostConfirmations() {
  const table = await tableOf("Ben");
  const { room, clock, media, moderator, players: [ben] } = table;
  let isLosing = true;
  const losing = withEachLink(media, (link) => ({
    ...link,
    onText: (listener) => link.onText((text) => {
      if (!isLosing || readDirectMessage(text)?.type !== "taken") listener(text);
    }),
  }));
  const anna = playerOf(room.join(), "Anna", emptyPlayerStorage(), clock, losing);
  await everythingDelivered();
  await admitEveryone(moderator);
  const stopLosing = () => {
    isLosing = false;
  };
  return { ...table, anna, ben, stopLosing };
}

test("without a confirmation within 10 seconds a message counts as not delivered, and sent again it appears once", async () => {
  const { anna, ben, stopLosing, pass } = await tableWithLostConfirmations();
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await writeTo(anna, bensSeat, "Are you there?");
  await pass(DELIVERY_LIMIT_MS - 1);
  expect(deliveryOf(anna, bensSeat)).toEqual(["Are you there?: underWay"]);
  await pass(1);
  expect(deliveryOf(anna, bensSeat)).toEqual(["Are you there?: failed"]);
  await writeTo(ben, annasSeat, "Yes");

  stopLosing();
  await writeAgain(anna, bensSeat);

  expect(deliveryOf(anna, bensSeat)).toEqual(["Yes: arrived", "Are you there?: arrived"]);
  expect(linesOf(ben, annasSeat)).toEqual(["Anna: Are you there?", "Ben: Yes"]);
});

test("a broken direct connection locks the Player Chat, and what was under way can be sent again once it is back", async () => {
  const { media, players: [anna, ben], pass } = await tableOf("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await writeTo(anna, bensSeat, "First");
  media.block(true);
  // the text is lost with the connection
  anna.write(bensSeat, "Second");
  media.breakLinksBetween("Anna", "Ben");
  await everythingDelivered();

  expect(chatOf(anna, bensSeat).lock).toBe("noDirectConnection");
  expect(chatOf(ben, annasSeat).lock).toBe("noDirectConnection");
  await writeTo(anna, bensSeat, "Third");
  await pass(DELIVERY_LIMIT_MS);
  expect(deliveryOf(anna, bensSeat)).toEqual(["First: arrived", "Second: failed"]);

  media.block(false);
  await pass(RETRY_PAUSE_MS + ATTEMPT_LIMIT_MS);
  expect(chatOf(anna, bensSeat).lock).toBeUndefined();
  await writeAgain(anna, bensSeat);
  expect(linesOf(ben, annasSeat)).toEqual(["Anna: First", "Anna: Second"]);
});

test("while the other Player is offline their Chat says so, and goes on when they return", async () => {
  const { players: [anna, ben], storages, join, pass } = await tableOf("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await writeTo(anna, bensSeat, "See you");
  ben.close();
  await pass(ABSENCE_LIMIT_MS);
  expect(chatOf(anna, bensSeat)).toMatchObject({ lock: "playerOffline", messages: [{}] });

  const benAgain = join("Ben", storages[1]);
  await everythingDelivered();
  await writeTo(anna, bensSeat, "Welcome back");

  expect(linesOf(benAgain, annasSeat)).toEqual(["Anna: See you", "Anna: Welcome back"]);
});

test("while the Moderator is offline Player Chats go on by the settings and the Phase last known", async () => {
  const { moderator, players: [anna, ben], host } = await tableOf("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  beginFirstDay(moderator);
  await setPlayerChats(moderator, { between: "neighbours" });
  moderator.close();
  await everythingDelivered();

  await writeTo(anna, bensSeat, "They are gone");
  await writeTo(ben, annasSeat, "Then let us plot");

  const lines = ["Anna: They are gone", "Ben: Then let us plot"];
  expect(linesOf(anna, bensSeat)).toEqual(lines);
  expect(linesOf(ben, annasSeat)).toEqual(lines);
  const returned = host();
  await everythingDelivered();
  await writeTo(anna, bensSeat, "Quiet now");
  expect(linesOf(ben, annasSeat)).toEqual([...lines, "Anna: Quiet now"]);
  await act(returned, { type: "nextPhase" });
  returned.close();
  await everythingDelivered();
  await writeTo(anna, bensSeat, "Still awake?");
  expect(chatOf(anna, bensSeat).lock).toBe("night");
  expect(chatOf(ben, annasSeat).messages).toHaveLength(3);
});

test("a changed setting or order of the Seats locks a Player Chat, which can still be read and goes on once it is allowed again", async () => {
  const { moderator, players: [anna, ben] } = await tableOf("Anna", "Ben", "Clara", "Dora");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  const move = (direction: "clockwise" | "counterclockwise") =>
    act(moderator, { type: "moveSeat", seat: bensSeat, direction });
  await writeTo(anna, bensSeat, "First");
  const locks = () => [chatOf(anna, bensSeat).lock, chatOf(ben, annasSeat).lock];

  await setPlayerChats(moderator, { between: "neighbours" });
  expect(locks()).toEqual([undefined, undefined]);
  await move("clockwise");
  expect(locks()).toEqual(["notNeighbours", "notNeighbours"]);
  await setPlayerChats(moderator, { between: "nobody" });
  expect(locks()).toEqual(["off", "off"]);
  await writeTo(anna, bensSeat, "Refused");
  expect(linesOf(anna, bensSeat)).toEqual(["Anna: First"]);

  await setPlayerChats(moderator, { between: "neighbours" });
  await move("counterclockwise");
  await writeTo(ben, annasSeat, "Second");
  expect(linesOf(anna, bensSeat)).toEqual(["Anna: First", "Ben: Second"]);
});

test("a Player in a Private Talk writes with one outside of it", async () => {
  const { players: [anna, ben, clara] } = await tableOf("Anna", "Ben", "Clara");
  await beginTalk(anna, ben);

  await writeTo(anna, seatOf(clara), "We talk about you");

  expect(linesOf(clara, seatOf(anna))).toEqual(["Anna: We talk about you"]);
});

test("Player Chats survive a reload of both pages with what was read, and one still under way counts as not delivered", async () => {
  const { media, players: [anna, ben], storages, join, pass } = await tableOf("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await writeTo(anna, bensSeat, "First");
  await writeTo(ben, annasSeat, "Second", "Third");
  anna.markRead(bensSeat);
  await writeTo(ben, annasSeat, "Fourth");
  anna.write(bensSeat, "Lost");
  media.breakLinksBetween("Anna", "Ben");
  anna.close();
  ben.close();
  await everythingDelivered();

  const annaAgain = join("Anna", storages[0]);
  const benAgain = join("Ben", storages[1]);
  await everythingDelivered();

  const arrived = ["First", "Second", "Third", "Fourth"].map((text) => `${text}: arrived`);
  expect(deliveryOf(annaAgain, bensSeat)).toEqual([...arrived, "Lost: failed"]);
  expect(chatOf(annaAgain, bensSeat).unread).toBe(1);
  expect(deliveryOf(benAgain, annasSeat)).toEqual(arrived);
  await writeAgain(annaAgain, bensSeat);
  await pass(DELIVERY_LIMIT_MS);
  expect(deliveryOf(annaAgain, bensSeat).at(-1)).toBe("Lost: arrived");
  expect(linesOf(benAgain, annasSeat).at(-1)).toBe("Anna: Lost");
});

/** Two tabs of Anna, of which the second one takes part. */
async function tableWithTwoTabs(...others: string[]) {
  const table = await tableOf("Ben", ...others);
  const { room, clock, media, moderator, players: [ben] } = table;
  const openTab = tabsOfOneBrowser();
  const line = cuttable(room.join());
  const first = playerOf(line.room, "Anna", openTab(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  await table.pass(1);
  const openSecond = async () => {
    const tab = playerOf(room.join(), "Anna", openTab(), clock, media);
    await everythingDelivered();
    return tab;
  };
  const second = await openSecond();
  const [annasSeat, bensSeat] = [first, ben].map(seatOf);
  return { ...table, ben, first, second, line, openSecond, openTab, annasSeat, bensSeat };
}

test("only the tab that takes part writes in Player Chats, and the other one shows them until it takes part again", async () => {
  const { ben, first, second, annasSeat, bensSeat, pass } = await tableWithTwoTabs();
  expect(chatOf(first, bensSeat).lock).toBe("otherPage");
  expect(chatOf(second, bensSeat).lock).toBeUndefined();

  await writeTo(first, bensSeat, "Refused");
  await writeTo(second, bensSeat, "From the second tab");
  await writeTo(ben, annasSeat, "To both");

  const lines = ["Anna: From the second tab", "Ben: To both"];
  for (const tab of [first, second]) expect(linesOf(tab, bensSeat)).toEqual(lines);
  expect(linesOf(ben, annasSeat)).toEqual(lines);
  expect(deliveryOf(first, bensSeat)).toEqual(["From the second tab: arrived", "To both: arrived"]);

  second.close();
  await pass(ABSENCE_LIMIT_MS);
  await writeTo(first, bensSeat, "Back in the first tab");
  expect(linesOf(ben, annasSeat).at(-1)).toBe("Anna: Back in the first tab");
});

test("what one tab sent last before it was closed counts as not delivered in the tab that takes part then", async () => {
  const { first, second, media, bensSeat, pass } = await tableWithTwoTabs();
  second.write(bensSeat, "Lost");
  media.breakLinks();
  second.close();
  await everythingDelivered();
  expect(deliveryOf(first, bensSeat)).toEqual(["Lost: underWay"]);

  await pass(ABSENCE_LIMIT_MS);

  expect(deliveryOf(first, bensSeat)).toEqual(["Lost: failed"]);
});

type SeatChange = (moderator: ModeratorSession, seat: SeatId, arrival: ArrivalId) => void;

test.each<[string, SeatChange]>([
  ["added", (moderator, _, arrival) => moderator.admit(arrival)],
  ["deleted", (moderator, seat) => moderator.act({ type: "deleteSeat", seat })],
  ["handed over", (moderator, seat, arrival) => moderator.admit(arrival, seat)],
])("what one tab has read stays read when a Seat is %s, also if the other one hears late of it", async (_, change) => {
  const { moderator, ben, players: [, clara], first, second, line, openSecond, join, annasSeat,
    bensSeat } = await tableWithTwoTabs("Clara");
  await write(ben, "To all");
  await writeTo(ben, annasSeat, "To you");
  await writeTo(moderator, annasSeat, "From the Moderator");
  const partners = ["table", bensSeat, theModerator];
  const unreadIn = (tab: Person) => partners.map((partner) => chatOf(tab, partner).unread);
  expect(unreadIn(first)).toEqual([1, 1, 1]);
  expect(unreadIn(second)).toEqual([1, 1, 1]);

  partners.forEach(second.markRead);
  expect(unreadIn(first)).toEqual([0, 0, 0]);
  line.cut();
  await everythingDelivered();
  await write(ben, "To all again");
  second.markRead("table");
  join("Dora");
  await everythingDelivered();
  change(moderator, seatOf(clara), get(moderator.arrivals)[0].id);
  await everythingDelivered();
  line.letThrough();
  await everythingDelivered();

  expect(unreadIn(first)).toEqual([0, 0, 0]);
  expect(unreadIn(second)).toEqual([0, 0, 0]);
  first.close();
  second.close();
  const reloaded = await openSecond();
  expect(unreadIn(reloaded)).toEqual([0, 0, 0]);
});

test("a tab that missed a message does not undo that another one has read it", async () => {
  const { ben, first, second, line, openSecond } = await tableWithTwoTabs();
  await write(ben, "To both tabs");
  line.cut();
  await everythingDelivered();
  await write(ben, "To the second tab only");
  second.markRead("table");

  first.markRead("table");
  first.close();
  second.close();
  const reloaded = await openSecond();

  expect(linesOf(reloaded)).toHaveLength(2);
  expect(publicChatOf(reloaded).unread).toBe(0);
});

test("a tab that hears late of a new game keeps what another one has written in it", async () => {
  const { moderator, ben, first, second, line, openTab, annasSeat, bensSeat } =
    await tableWithTwoTabs();
  await writeTo(ben, annasSeat, "Of the last game");
  line.cut();
  await everythingDelivered();
  await act(moderator, { type: "newGame" });
  await writeTo(second, bensSeat, "Of the new game");
  first.markRead(bensSeat);
  line.letThrough();
  await everythingDelivered();

  for (const tab of [first, second]) {
    expect(linesOf(tab, bensSeat)).toEqual(["Anna: Of the new game"]);
  }
  expect(keptChatsOf(openTab())?.messages.map(({ text }) => text)).toEqual(["Of the new game"]);
});

test.each([
  ["the one who writes", "Anna"],
  ["the other one", "Ben"],
])("while %s has not heard of a new game, a message is neither taken nor confirmed, and it shows once in the new one", async (_, late) => {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const pass = passing(clock);
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock, media);
  const lines = ["Anna", "Ben"].map(() => withheld(room.join(), "view"));
  const [anna, ben] = ["Anna", "Ben"].map((name, index) =>
    playerOf(lines[index].room, name, emptyPlayerStorage(), clock, media));
  await everythingDelivered();
  await admitEveryone(moderator);
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  const lateLine = lines[late === "Anna" ? 0 : 1];
  lateLine.hold();
  await act(moderator, { type: "newGame" });

  await writeTo(anna, bensSeat, "Between the games");

  expect(linesOf(ben, annasSeat)).toEqual([]);
  expect(deliveryOf(anna, bensSeat)).toEqual(["Between the games: underWay"]);
  await lateLine.letThrough();
  await pass(DELIVERY_LIMIT_MS);
  expect(linesOf(ben, annasSeat)).toEqual([]);
  // what was written in the last game is gone with it
  const left = late === "Anna" ? [] : ["Between the games: failed"];
  expect(deliveryOf(anna, bensSeat)).toEqual(left);
  await writeTo(anna, bensSeat, "In the new game");
  expect(linesOf(ben, annasSeat)).toEqual(["Anna: In the new game"]);
});

test("a tab that works through older views late deletes nothing that another tab has stored since", async () => {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock, media);
  const openTab = tabsOfOneBrowser();
  const line = withheld(room.join(), "view");
  const first = playerOf(line.room, "Anna", openTab(), clock, media);
  const clara = playerOf(room.join(), "Clara", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  const [annasSeat, clarasSeat] = [first, clara].map(seatOf);
  await passing(clock)(1);
  const second = playerOf(room.join(), "Anna", openTab(), clock, media);
  await everythingDelivered();
  const newcomer = async (name: string, seat?: SeatId) => {
    const player = playerOf(room.join(), name, emptyPlayerStorage(), clock, media);
    await everythingDelivered();
    moderator.admit(get(moderator.arrivals)[0].id, seat);
    await everythingDelivered();
    return player;
  };

  line.hold();
  const dora = await newcomer("Dora", clarasSeat);
  const emil = await newcomer("Emil");
  await writeTo(dora, annasSeat, "I sit where Clara sat");
  await writeTo(emil, annasSeat, "I am new");
  await line.letThrough();

  for (const tab of [first, second]) {
    expect(linesOf(tab, clarasSeat)).toEqual(["Dora: I sit where Clara sat"]);
    expect(linesOf(tab, seatOf(emil))).toEqual(["Emil: I am new"]);
  }
  expect(keptChatsOf(openTab())?.messages).toHaveLength(2);
});

test("a tab that hears late of a hand-over does not take words of the person before for those of the new one", async () => {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock, media);
  const openTab = tabsOfOneBrowser();
  const first = playerOf(room.join(), "Anna", openTab(), clock, media);
  const clarasLine = cuttable(room.join());
  const clara = playerOf(clarasLine.room, "Clara", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  const [annasSeat, clarasSeat] = [first, clara].map(seatOf);
  await passing(clock)(1);
  const line = withheld(room.join(), "view", "roster");
  const second = playerOf(line.room, "Anna", openTab(), clock, media);
  playerOf(room.join(), "Dora", emptyPlayerStorage(), clock, media);
  await everythingDelivered();

  // only the first tab hears of it, but only the second one is connected with Clara
  clarasLine.cut();
  line.hold();
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id, clarasSeat);
  await everythingDelivered();
  await writeTo(clara, annasSeat, "From Clara");
  await writeTo(second, clarasSeat, "To Clara");
  await line.letThrough();

  for (const tab of [first, second]) expect(linesOf(tab, clarasSeat)).toEqual([]);
});

/** What the Moderator's browser keeps; once it is full, the last game before that stays. */
function fillableStorage() {
  const storage = emptyGameStorage();
  let isFull = false;
  const keepGame: typeof storage.keepGame = (game) => {
    if (!isFull) storage.keepGame(game);
  };
  const fill = (full: boolean) => {
    isFull = full;
  };
  return { gameStorage: { ...storage, keepGame }, fill };
}

/**
 * Anna has several tabs, Clara's Seat went to Dora, and then a new game may have begun, but the
 * Moderator's browser was already full.
 */
async function tableWithLostGame({ tabs, isNewGame }: { tabs: number; isNewGame: boolean }) {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const { gameStorage, fill } = fillableStorage();
  const host = () => moderatorOf(room.host(), gameStorage, clock, media);
  const openTab = tabsOfOneBrowser();
  const openAnna = async () => {
    const tab = playerOf(room.join(), "Anna", openTab(), clock, media);
    await everythingDelivered();
    return tab;
  };
  const annas = [await openAnna()];
  const clara = playerOf(room.join(), "Clara", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  const moderator = host();
  await everythingDelivered();
  await admitEveryone(moderator);
  const clarasSeat = seatOf(clara);
  await passing(clock)(1);
  while (annas.length < tabs) annas.push(await openAnna());
  const dora = playerOf(room.join(), "Dora", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  fill(true);
  moderator.admit(get(moderator.arrivals)[0].id, clarasSeat);
  await everythingDelivered();
  if (isNewGame) await act(moderator, { type: "newGame" });
  await writeTo(dora, seatOf(annas[0]), "Of the lost game");
  moderator.close();
  await everythingDelivered();
  fill(false);
  return { annas, dora, clarasSeat, host, openAnna, openTab };
}

test.each([
  ["stays open", false],
  ["is reloaded meanwhile", true],
])("when the Moderator returns with an earlier game, a page that %s goes on in it, and nothing of the lost one shows in a later game", async (_, isReloaded) => {
  const { annas: [first], dora, clarasSeat: dorasSeat, host, openAnna, openTab } =
    await tableWithLostGame({ tabs: 1, isNewGame: true });
  if (isReloaded) first.close();
  const returned = host();
  await everythingDelivered();
  const anna = isReloaded ? await openAnna() : first;

  expect(linesOf(anna, dorasSeat)).toEqual([]);
  await writeTo(anna, dorasSeat, "Of the game that is back");
  expect(linesOf(dora, seatOf(anna))).toEqual(["Anna: Of the game that is back"]);
  expect(keptChatsOf(openTab())?.messages).toMatchObject([{ text: "Of the game that is back" }]);

  await act(returned, { type: "newGame" });
  for (const [person, partner] of [[anna, dorasSeat], [dora, seatOf(anna)]] as const) {
    expect(linesOf(person, partner)).toEqual([]);
  }
  expect(keptChatsOf(openTab())?.messages).toEqual([]);
});

test.each([
  ["stay open", false],
  ["are reloaded meanwhile", true],
])("when the Moderator returns with an earlier seating, two tabs of a Seat that %s go on by it together", async (_, isReloaded) => {
  const { annas, dora, clarasSeat: dorasSeat, host, openAnna, openTab } =
    await tableWithLostGame({ tabs: 2, isNewGame: false });
  if (isReloaded) annas.forEach((tab) => tab.close());
  host();
  await everythingDelivered();
  const [first, second] = isReloaded ? [await openAnna(), await openAnna()] : annas;
  const annasSeat = seatOf(first);

  await writeTo(dora, annasSeat, "Do you read me?");
  const [writing] = [first, second].filter((tab) => chatOf(tab, dorasSeat).lock === undefined);
  await writeTo(writing, dorasSeat, "I do");

  // by the earlier seating it is still the Seat of Clara
  const lines = ["Clara: Do you read me?", "Anna: I do"];
  for (const tab of [first, second]) expect(linesOf(tab, dorasSeat)).toEqual(lines);
  expect(linesOf(dora, annasSeat)).toEqual(lines);
  expect(keptChatsOf(openTab())?.messages).toHaveLength(2);
});

test("two tabs of one browser with different Seats keep their Chats apart, until the Room is closed", async () => {
  const { room, clock, media, moderator, players: [ben], pass } = await tableOf("Ben");
  const openTab = tabsOfOneBrowser();
  const storages = [openTab(), openTab()];
  const [anna, zoe] = ["Anna", "Zoe"].map((name, index) =>
    playerOf(room.join(), name, storages[index], clock, media));
  await everythingDelivered();
  const kept = [];
  for (const storage of storages) {
    moderator.admit(get(moderator.arrivals)[0].id);
    await everythingDelivered();
    kept.push(storage.chatsOf(storage.seat()!.proof));
  }
  const bensSeat = seatOf(ben);
  await writeTo(anna, bensSeat, "From Anna");
  await writeTo(zoe, bensSeat, "From Zoe");
  await write(ben, "To all");

  anna.markRead("table");
  await writeTo(anna, bensSeat, "Once more");

  expect([anna, zoe].map((tab) => publicChatOf(tab).unread)).toEqual([0, 1]);
  expect(linesOf(anna, bensSeat)).toEqual(["Anna: From Anna", "Anna: Once more"]);
  expect(linesOf(zoe, bensSeat)).toEqual(["Zoe: From Zoe"]);
  const zoesText = JSON.stringify(kept[1].read());
  expect(zoesText).not.toContain("From Anna");

  await act(moderator, { type: "deleteSeat", seat: seatOf(anna) });
  expect(kept[0].read()).toBeUndefined();
  expect(kept[1].read()?.messages).toMatchObject([{ text: "From Zoe" }]);
  // as left behind by a tab that was closed
  kept[0].keep(kept[1].read()!);
  moderator.leave();
  await pass(0);
  expect(kept.map((chats) => chats.read())).toEqual([undefined, undefined]);
});

test.each([
  ["the direct one first", ["direct", "public"]],
  ["the public one first", ["public", "direct"]],
])("messages with the same id in several Chats stand side by side, %s", async (_, order) => {
  const { moderator, anna, ben, clara, say, tell, heard } = await tableWithChangedClara();
  const id = crypto.randomUUID();

  for (const way of order) {
    if (way === "direct") await say("Only to you", id);
    else await tell({ type: "chat", id, to: "table", text: "To all" });
  }
  await tell({ type: "chat", id, to: "moderator", text: "Only to the Moderator" });

  expect(heard(ben)).toEqual(["Clara: Only to you"]);
  expect(linesOf(ben)).toEqual(["Clara: To all"]);
  expect(linesOf(anna)).toEqual(["Clara: To all"]);
  expect(linesOf(moderator)).toEqual(["Clara: To all"]);
  expect(linesOf(moderator, seatOf(clara))).toEqual(["Clara: Only to the Moderator"]);
});

test("nobody keeps a message from being sent again by using its id in another Chat", async () => {
  const { media, ben, clara, tell, heard, pass } = await tableWithChangedClara();
  const clarasSeat = seatOf(clara);
  ben.write(clarasSeat, "Lost");
  const [{ id }] = chatOf(ben, clarasSeat).messages;
  media.breakLinksBetween("Ben", "Clara");
  await pass(RETRY_PAUSE_MS);
  await tell({ type: "chat", id, to: "table", text: "To all" });

  await writeAgain(ben, clarasSeat);

  expect(deliveryOf(ben, clarasSeat)).toEqual(["Lost: arrived"]);
  expect(heard(ben)).toEqual(linesOf(clara, seatOf(ben)));
  expect(linesOf(ben)).toEqual(["Clara: To all"]);
});
