// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { writeDirectMessage } from "../chat/directMessage";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { inMemoryMedia, type InMemoryNetwork } from "../media/inMemoryMedia.fixtures";
import { ATTEMPT_LIMIT_MS, RETRY_PAUSE_MS } from "../media/steadyLink";
import { everythingDelivered, fakeClock, passing } from "../shared/fakeClock.fixtures";
import { theModerator } from "../table/person";
import { DELIVERY_LIMIT_MS } from "./chatDelivery";
import {
  chatOf, deliveryOf, keptChatsOf, linesOf, publicChatOf, setPlayerChats, write, writeAgain,
  writeTo,
} from "./chatTable.fixtures";
import {
  act, admitEveryone, cuttable, tableOf, withEachLink, withLinksOf,
} from "./mediaTable.fixtures";
import { ABSENCE_LIMIT_MS } from "./seatPresences";
import {
  emptyGameStorage, emptyPlayerStorage, intercepted, moderatorName, moderatorOf, playerOf,
  recordingSent, tabsOfOneBrowser,
} from "./sessions.fixtures";
import { beginTalk, seatOf } from "./talkTable.fixtures";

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

/**
 * A table where the test knows all that arrives at the Moderator's browser and at each Player's.
 */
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
  expect(keptChatsOf(bensStorage)?.messages.map(({ text }) => text))
    .toEqual(["Welcome", "Thank you"]);
  expect(sentToDora()).toContain("Welcome");
  for (const text of [secret, "Then watch well", "Only for you"]) {
    expect(sentToDora()).not.toContain(text);
  }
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
async function tableWithTwoTabs() {
  const table = await tableOf("Ben");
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
  return { ...table, ben, first, second, line, openSecond, annasSeat, bensSeat };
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
