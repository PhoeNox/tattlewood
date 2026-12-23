// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import {
  inMemoryMedia, silence, type InMemoryMedia, type InMemoryMicrophone, type InMemoryNetwork,
} from "../media/inMemoryMedia.fixtures";
import type { ConnectMedia, MediaLink } from "../media/mediaLink";
import { islandPair } from "../content/testing/islandContent";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { JoinedRoom, PeerLink } from "../connection/room";
import type { TalkAction } from "../talk/talkAction";
import { theModerator } from "../talk/talks";
import { nothingOfTalks } from "../talk/talksView";
import {
  act, admitEveryone, cuttable, showRoles, tableOf, turnOn, type Person,
} from "./mediaTable.fixtures";
import { readModeratorMessage, type ModeratorMessage } from "./messages";
import type { ModeratorSession, TableAction } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import { ABSENCE_LIMIT_MS } from "./seatPresences";
import {
  clockWithLateTimers, emptyGameStorage, emptyPlayerStorage, everythingDelivered, fakeClock,
  moderatorOf, playerOf,
} from "./sessions.fixtures";

/** The Seat of a Player, or the id of the Moderator. */
function seatOf(person: Person) {
  if (!("view" in person)) return theModerator;
  const view = get(person.view);
  if (view === undefined) throw new Error("no Seat yet");
  return view.ownSeat;
}

async function talk(person: Person, action: TalkAction) {
  person.talk(action);
  await everythingDelivered();
}

function ask(asking: Person, asked: Person) {
  return talk(asking, { type: "ask", to: seatOf(asked) });
}

function answer(asked: Person, asking: Person, accepted: boolean) {
  return talk(asked, { type: "answer", from: seatOf(asking), accepted });
}

async function beginTalk(asking: Person, asked: Person) {
  await ask(asking, asked);
  await answer(asked, asking, true);
}

/** Everyone has microphone and Camera on, in the order Moderator, Anna, Ben, Clara. */
async function tableWithEverythingOn() {
  const table = await tableOf("Anna", "Ben", "Clara");
  const { moderator, players, media } = table;
  for (const person of [moderator, ...players]) await turnOn(person, "camera", "microphone");
  const [anna, ben, clara] = players;
  const [moderators, annas, bens, claras] = media.cameras.map(({ picture }, index) =>
    ({ sound: media.microphones[index].sound, picture }));
  return { ...table, anna, ben, clara, sent: { moderators, annas, bens, claras } };
}

const nothing = { sound: undefined, picture: undefined };

/** Sound and picture that arrive at this person, whatever their page makes of it. */
function arrivingAt(media: InMemoryMedia, at: string, from: string) {
  const arriving = media.arriving(at, from);
  return { sound: arriving?.sound, picture: arriving?.picture };
}

/** Where the others sit whom this person hears, and whose frame is lit; the Moderator has no Seat. */
function speakersFor(person: ModeratorSession | PlayerSession) {
  const others = get(person.mesh.others);
  const seats = (chosen: typeof others) => chosen.map(({ presence }) => presence.seat);
  return {
    heard: seats(others.filter(({ sound }) => sound !== undefined && sound !== silence)),
    lit: seats(others.filter(({ status }) => status?.speaking === true)),
  };
}

/** The talks that this person may know of. */
function peopleTalking(person: ModeratorSession | PlayerSession) {
  return get(person.talks).running?.map(({ people }) => people);
}

test("once a Talk Request is accepted, only the two get sound and picture of each other", async () => {
  const { anna, ben, media, sent } = await tableWithEverythingOn();

  await ask(anna, ben);

  expect(get(ben.talks).askedBy).toEqual([seatOf(anna)]);
  expect(get(anna.talks).asked).toEqual([seatOf(ben)]);
  expect(arrivingAt(media, "Clara", "Anna")).toEqual(sent.annas);
  expect(arrivingAt(media, "Moderator", "Ben")).toEqual(sent.bens);

  await answer(ben, anna, true);

  const people = [seatOf(anna), seatOf(ben)];
  expect(get(anna.talks).ownTalk?.people).toEqual(people);
  expect(get(ben.talks).ownTalk?.people).toEqual(people);
  expect(arrivingAt(media, "Anna", "Ben")).toEqual(sent.bens);
  expect(arrivingAt(media, "Ben", "Anna")).toEqual(sent.annas);
  for (const outside of ["Clara", "Moderator"]) {
    expect(arrivingAt(media, outside, "Anna")).toEqual(nothing);
    expect(arrivingAt(media, outside, "Ben")).toEqual(nothing);
  }
  expect(arrivingAt(media, "Clara", "Moderator")).toEqual(sent.moderators);
});

test("those in a talk do not hear the table, and nobody outside is told that they speak", async () => {
  const { anna, ben, clara, moderator, media } = await tableWithEverythingOn();
  await beginTalk(anna, ben);
  const toldBefore = media.arriving("Clara", "Anna")?.told.length;

  media.microphones.forEach(({ speak }) => speak(true));
  await everythingDelivered();

  expect(speakersFor(anna)).toEqual({ heard: [seatOf(ben)], lit: [undefined, seatOf(ben), seatOf(clara)] });
  expect(speakersFor(clara)).toEqual({ heard: [undefined], lit: [undefined] });
  expect(speakersFor(moderator)).toEqual({ heard: [seatOf(clara)], lit: [seatOf(clara)] });
  expect(media.arriving("Clara", "Anna")?.told).toHaveLength(toldBefore ?? 0);
});

test("a declined Talk Request is gone for both, who stay at the table", async () => {
  const { anna, ben, media, sent } = await tableWithEverythingOn();
  await ask(anna, ben);

  await answer(ben, anna, false);

  for (const player of [anna, ben]) {
    expect(get(player.talks)).toMatchObject({ running: [], mayAsk: true, askedBy: [], asked: [] });
  }
  expect(arrivingAt(media, "Clara", "Anna")).toEqual(sent.annas);
});

test("whoever is left alone stays in the talk until they return to the table as well", async () => {
  const { anna, ben, clara, media, sent } = await tableWithEverythingOn();
  await beginTalk(anna, ben);

  await talk(anna, { type: "leave" });

  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(get(ben.talks).ownTalk?.people).toEqual([seatOf(ben)]);
  expect(peopleTalking(clara)).toEqual([[seatOf(ben)]]);
  expect(arrivingAt(media, "Clara", "Anna")).toEqual(sent.annas);
  expect(arrivingAt(media, "Anna", "Ben")).toEqual(nothing);

  await talk(ben, { type: "leave" });

  expect(peopleTalking(clara)).toEqual([]);
  expect(arrivingAt(media, "Anna", "Ben")).toEqual(sent.bens);
  expect(speakersFor(ben).heard).toEqual([undefined, seatOf(anna), seatOf(clara)]);
});

/** Anna and Ben talk, and Clara is at the table. */
async function tableWithTalkAndClara() {
  const table = await tableWithEverythingOn();
  await beginTalk(table.anna, table.ben);
  return table;
}

test.each([
  { who: "whoever asks from the table", asker: "clara", asked: "anna" },
  { who: "whoever is asked from the talk", asker: "anna", asked: "clara" },
] as const)("$who, the one at the table joins the talk", async ({ asker, asked }) => {
  const table = await tableWithTalkAndClara();
  const { anna, ben, clara, media, sent } = table;

  await beginTalk(table[asker], table[asked]);

  const people = [seatOf(anna), seatOf(ben), seatOf(clara)];
  expect(peopleTalking(clara)).toEqual([people]);
  expect(arrivingAt(media, "Clara", "Ben")).toEqual(sent.bens);
  expect(arrivingAt(media, "Ben", "Clara")).toEqual(sent.claras);
  expect(arrivingAt(media, "Moderator", "Clara")).toEqual(nothing);
});

test("of two talks, whoever asked leaves theirs for that of the asked person", async () => {
  const table = await tableOf("Anna", "Ben", "Clara", "Dora");
  const { players: [anna, ben, clara, dora], media } = table;
  await turnOn(anna, "microphone");
  await beginTalk(anna, ben);
  await beginTalk(clara, dora);

  await beginTalk(anna, clara);

  const people = [[seatOf(ben)], [seatOf(clara), seatOf(dora), seatOf(anna)]];
  expect(peopleTalking(ben)).toEqual(people);
  expect(arrivingAt(media, "Ben", "Anna")).toEqual(nothing);
  expect(arrivingAt(media, "Dora", "Anna").sound).toBe(media.microphones[0].sound);
});

/** Anna and Ben talk, Clara and Dora are at the table. */
async function tableOfTwoInTalkAndTwoAtTable() {
  const table = await tableOf("Anna", "Ben", "Clara", "Dora");
  const [anna, ben, clara, dora] = table.players;
  await beginTalk(anna, ben);
  return { ...table, anna, ben, clara, dora };
}

test("only the asked person sees a Talk Request to someone in a talk and decides alone", async () => {
  const { anna, ben, clara, moderator } = await tableOfTwoInTalkAndTwoAtTable();
  const before = get(ben.talks);

  await ask(clara, anna);

  expect(get(anna.talks).askedBy).toEqual([seatOf(clara)]);
  expect(get(ben.talks)).toBe(before);
  expect(get(moderator.talks).askedBy).toEqual([]);

  await answer(ben, clara, true);

  expect(get(clara.talks).ownTalk).toBeUndefined();
});

test.each([
  { event: "they join a running talk by asking into it", asker: "clara", asked: "anna" },
  { event: "they join a running talk that asks them", asker: "anna", asked: "clara" },
] as const)("the open Talk Requests of a sender lapse when $event", async ({ asker, asked }) => {
  const table = await tableOfTwoInTalkAndTwoAtTable();
  const { clara, dora } = table;
  await ask(clara, dora);

  await beginTalk(table[asker], table[asked]);

  expect(get(dora.talks).askedBy).toEqual([]);
  expect(get(clara.talks).asked).toEqual([]);
});

test("the open Talk Requests of a sender lapse when they leave their talk, those to them stay", async () => {
  const { anna, clara, dora } = await tableOfTwoInTalkAndTwoAtTable();
  await ask(anna, clara);
  await ask(dora, anna);

  await talk(anna, { type: "leave" });

  expect(get(clara.talks).askedBy).toEqual([]);
  expect(get(anna.talks).askedBy).toEqual([seatOf(dora)]);
});

test("the open Talk Requests of a sender stay when a new talk begins with them, so that several can join", async () => {
  const { players: [anna, ben, clara] } = await tableOf("Anna", "Ben", "Clara");
  await ask(anna, ben);
  await ask(anna, clara);

  await answer(ben, anna, true);

  expect(get(clara.talks).askedBy).toEqual([seatOf(anna)]);

  await answer(clara, anna, true);

  expect(peopleTalking(anna)).toEqual([[seatOf(anna), seatOf(ben), seatOf(clara)]]);
});

test("Talk Requests between two people in the same talk lapse, and none can be sent", async () => {
  const { anna, ben, clara } = await tableOfTwoInTalkAndTwoAtTable();
  await ask(anna, clara);
  await ask(clara, ben);

  await answer(ben, clara, true);

  expect(get(clara.talks).askedBy).toEqual([]);
  expect(get(anna.talks).asked).toEqual([]);

  await ask(clara, anna);

  expect(get(anna.talks).askedBy).toEqual([]);
});

/** A game connection over which the test can keep messages of these kinds back for a while. */
function withheld(room: JoinedRoom, ...types: ModeratorMessage["type"][]) {
  let held: (() => void)[] | undefined;
  const connect = async () => {
    const link = await room.connect();
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      const type = readModeratorMessage(text)?.type;
      if (held !== undefined && type !== undefined && types.includes(type)) {
        held.push(() => listener(text));
      } else {
        listener(text);
      }
    });
    return { ...link, onMessage };
  };
  const hold = () => {
    held = [];
  };
  const letThrough = async () => {
    held?.forEach((deliver) => deliver());
    held = undefined;
    await everythingDelivered();
  };
  return { room: { ...room, connect }, hold, letThrough };
}

test("those in a talk send to a newcomer only once their own page shows the newcomer in it", async () => {
  const { players: [ben, clara], moderator, room, media, clock } = await tableOf("Ben", "Clara");
  const { room: line, hold, letThrough } = withheld(room.join(), "talks");
  const anna = playerOf(line, "Anna", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  await turnOn(anna, "camera", "microphone");
  await beginTalk(anna, ben);
  hold();

  await beginTalk(clara, ben);

  expect(get(clara.talks).ownTalk?.people).toContain(seatOf(anna));
  expect(arrivingAt(media, "Clara", "Anna")).toEqual(nothing);

  await letThrough();

  const [{ picture }] = media.cameras;
  const [{ sound }] = media.microphones;
  expect(arrivingAt(media, "Clara", "Anna")).toEqual({ sound, picture });
});

const running: readonly TableAction[] = [
  { type: "chooseGame", ...islandPair() }, { type: "showRoles" }, { type: "nextPhase" },
];
const startingByDay: TableAction = {
  type: "chooseGame",
  roleSet: islandPair().roleSet,
  rulebook: { ...islandPair().rulebook, startsWith: "day" },
};
const winner: TableAction = { type: "chooseWinner", team: "islanders" };

/** Anna and Ben talk, and Clara has asked Dora. */
async function tableWithTalk(before: readonly TableAction[]) {
  const table = await tableOf("Anna", "Ben", "Clara", "Dora");
  const { moderator, players: [anna, ben, clara, dora] } = table;
  for (const action of before) await act(moderator, action);
  await beginTalk(anna, ben);
  await ask(clara, dora);
  expect(peopleTalking(moderator)).toEqual([[seatOf(anna), seatOf(ben)]]);
  expect(get(dora.talks).askedBy).toEqual([seatOf(clara)]);
  return { ...table, anna, ben, clara, dora };
}

test.each([
  { event: "nightfall", before: running, action: { type: "nextPhase" } },
  { event: "the first Phase by day", before: [startingByDay], action: { type: "showRoles" } },
  {
    event: "the first Phase by night",
    before: [{ type: "chooseGame", ...islandPair() }],
    action: { type: "showRoles" },
  },
  {
    event: "the morning after a winner was entered by night",
    before: [...running, { type: "nextPhase" }, winner],
    action: { type: "nextPhase" },
  },
  {
    event: "a winner that is taken back by night",
    before: [...running, { type: "nextPhase" }, winner],
    action: { type: "chooseWinner", team: undefined },
  },
] satisfies { event: string; before: readonly TableAction[]; action: TableAction }[])(
  "$event ends the talk and all open Talk Requests",
  async ({ before, action }) => {
    const { moderator, anna, ben, dora } = await tableWithTalk(before);

    await act(moderator, action);

    expect(get(anna.talks).ownTalk).toBeUndefined();
    expect(get(ben.talks).ownTalk).toBeUndefined();
    expect(get(dora.talks).askedBy).toEqual([]);
  },
);

test.each([
  { event: "a winner entered by day", before: running, action: winner },
  { event: "a new game by day", before: running, action: { type: "newGame" } },
  {
    event: "a new game after a winner was entered by night",
    before: [...running, { type: "nextPhase" }, winner],
    action: { type: "newGame" },
  },
  { event: "a game chosen before the first one", before: [], action: startingByDay },
] satisfies { event: string; before: readonly TableAction[]; action: TableAction }[])(
  "$event ends neither the talk nor a Talk Request",
  async ({ before, action }) => {
    const { moderator, anna, ben, clara, dora } = await tableWithTalk(before);

    await act(moderator, action);

    expect(get(anna.talks).ownTalk?.people).toEqual([seatOf(anna), seatOf(ben)]);
    expect(get(dora.talks).askedBy).toEqual([seatOf(clara)]);
  },
);

test("a Nomination ends no talk, and the dead talk like everyone else", async () => {
  const { moderator, anna, ben, clara, dora } = await tableWithTalk(running);

  await act(moderator, { type: "nominate", nominator: seatOf(clara), nominee: seatOf(anna) });
  await act(moderator, { type: "changeLife", seat: seatOf(dora), life: "dead" });
  await answer(dora, clara, true);

  expect(peopleTalking(moderator)).toEqual([
    [seatOf(anna), seatOf(ben)], [seatOf(clara), seatOf(dora)],
  ]);
});

test("by night no Player can send a Talk Request, not even with a changed browser", async () => {
  const { moderator, players: [anna, ben] } = await tableOf("Anna", "Ben");
  await showRoles(moderator);
  expect(get(anna.talks).mayAsk).toBe(false);

  await ask(anna, ben);

  expect(get(anna.talks).asked).toEqual([]);
  expect(get(ben.talks).askedBy).toEqual([]);
});

/** Every message that reaches the pages that join by it. */
function recorded(room: JoinedRoom) {
  const received: ModeratorMessage[] = [];
  const connect = async () => {
    const link = await room.connect();
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      const message = readModeratorMessage(text);
      if (message !== undefined) received.push(message);
      listener(text);
    });
    return { ...link, onMessage };
  };
  return { room: { ...room, connect }, received };
}

/** Clara's messages are recorded from the moment on at which everyone sits. */
async function tableWithRecordedClara() {
  const table = await tableOf("Anna", "Ben");
  const { moderator, players: [anna, ben], room, media, clock } = table;
  const { room: line, received } = recorded(room.join());
  const clara = playerOf(line, "Clara", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  const typesSince = async (step: () => Promise<void>) => {
    received.length = 0;
    await step();
    return received.map(({ type }) => type);
  };
  return { ...table, anna, ben, clara, received, typesSince };
}

test("a Talk Request is told to nobody but the two, and nothing is told twice", async () => {
  const { moderator, anna, ben, clara, typesSince } = await tableWithRecordedClara();

  expect(await typesSince(() => ask(anna, ben))).toEqual([]);
  expect(await typesSince(() => answer(ben, anna, false))).toEqual([]);
  expect(get(moderator.talks)).toMatchObject({ askedBy: [], asked: [] });

  expect(await typesSince(() => beginTalk(anna, ben))).toEqual(["talks"]);
  expect(peopleTalking(clara)).toEqual([[seatOf(anna), seatOf(ben)]]);

  const life: TableAction = { type: "changeLife", seat: seatOf(clara), life: "dead" };
  expect(await typesSince(() => act(moderator, life))).toEqual(["view"]);
});

test("the news that a talk ends goes out ahead of the view", async () => {
  const { moderator, anna, clara, typesSince } = await tableWithRecordedClara();
  for (const action of running) await act(moderator, action);
  await beginTalk(anna, clara);

  const types = await typesSince(() => act(moderator, { type: "nextPhase" }));

  expect(types).toEqual(["talks", "view"]);
});

test("a talk has a random id and leaves the game and its History as they were", async () => {
  const { moderator, players: [anna, ben] } = await tableOf("Anna", "Ben");
  for (const action of running) await act(moderator, action);
  const before = get(moderator.game);

  await beginTalk(anna, ben);

  expect(get(anna.talks).ownTalk?.id).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  expect(get(moderator.game)).toBe(before);
});

/** A game connection that a Player loses at once, while the Moderator notices it only later. */
function noticedLate(room: JoinedRoom) {
  let lose = () => {};
  let notice = () => {};
  const connect = async () => {
    const link = await room.connect();
    let isLost = false;
    const lost = new Promise<void>((resolve) => {
      lose = () => {
        isLost = true;
        notice = link.close;
        resolve();
      };
    });
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      if (!isLost) listener(text);
    });
    return { ...link, onMessage, closed: Promise.race([link.closed, lost]) };
  };
  return { room: { ...room, connect }, lose: () => lose(), notice: () => notice() };
}

test("whoever returns before the Moderator notices the loss is at the table, and a talk begun since outlasts the old connection", async () => {
  const { players: [ben], moderator, room, media, clock } = await tableOf("Ben");
  const { room: line, lose, notice } = noticedLate(room.join());
  const anna = playerOf(line, "Anna", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  await beginTalk(anna, ben);

  lose();
  await everythingDelivered();

  expect(get(anna.talks)).toMatchObject({ mayAsk: true });
  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(peopleTalking(moderator)).toEqual([[seatOf(ben)]]);

  await talk(ben, { type: "leave" });
  await beginTalk(anna, ben);
  notice();
  await everythingDelivered();

  expect(get(anna.talks).ownTalk?.people).toEqual([seatOf(anna), seatOf(ben)]);
  expect(get(ben.talks).ownTalk?.people).toEqual([seatOf(anna), seatOf(ben)]);
});

/** Anna talks with Ben and has a game connection that the test can cut. */
async function tableWithCuttableAnna() {
  const table = await tableOf("Ben");
  const { moderator, players: [ben], room, media, clock } = table;
  const { room: line, cut, letThrough } = cuttable(room.join());
  const storage = emptyPlayerStorage();
  const anna = playerOf(line, "Anna", storage, clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  await turnOn(anna, "microphone");
  await beginTalk(anna, ben);
  return { ...table, anna, ben, storage, cut, letThrough };
}

test("whoever loses the game connection is back at the table at once, and stays there when it returns", async () => {
  const { moderator, anna, ben, media, cut, letThrough } = await tableWithCuttableAnna();
  expect(media.arriving("Moderator", "Anna")?.sound).toBeUndefined();

  cut();
  await everythingDelivered();

  expect(get(anna.talks)).toEqual({ mayAsk: false, askedBy: [], asked: [], declinedBy: [] });
  expect(media.arriving("Moderator", "Anna")?.sound).toBe(media.microphones[0].sound);
  expect(peopleTalking(moderator)).toEqual([[seatOf(ben)]]);

  letThrough();
  await everythingDelivered();

  expect(get(anna.talks)).toMatchObject({ mayAsk: true });
  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(peopleTalking(anna)).toEqual([[seatOf(ben)]]);
});

test("a later tab of the same Seat takes over at the table, and the earlier one knows of no talk any more", async () => {
  const { anna, ben, storage, join, clock } = await tableWithCuttableAnna();
  clock.advance(1);

  const later = join("Anna", storage);
  await everythingDelivered();

  expect(get(anna.talks)).toEqual({ mayAsk: false, askedBy: [], asked: [], declinedBy: [] });
  expect(get(later.talks).ownTalk).toBeUndefined();
  expect(peopleTalking(later)).toEqual([[seatOf(ben)]]);

  await ask(anna, ben);
  await talk(ben, { type: "leave" });
  await ask(anna, ben);
  expect(get(ben.talks).askedBy).toEqual([]);

  later.close();
  await everythingDelivered();
  clock.advance(ABSENCE_LIMIT_MS);
  await everythingDelivered();
  expect(get(anna.talks)).toMatchObject({ running: [], mayAsk: true, askedBy: [], asked: [] });
});

test("a Player without a page cannot be asked, which the others know by day", async () => {
  const { anna, ben, cut } = await tableWithCuttableAnna();
  await talk(ben, { type: "leave" });
  const everyone = new Set([theModerator, seatOf(anna), seatOf(ben)]);
  expect(new Set(get(ben.talks).connected)).toEqual(everyone);
  cut();
  await everythingDelivered();
  expect(get(ben.talks).connected).toEqual([theModerator, seatOf(ben)]);

  await ask(ben, anna);

  expect(get(ben.talks).asked).toEqual([]);
});

test("by night nobody is told of talks when a Player comes or goes", async () => {
  const { moderator, anna, clara, typesSince } = await tableWithRecordedClara();
  await act(moderator, running[0]);
  await act(moderator, running[1]);
  expect(get(clara.talks)).toEqual({ mayAsk: false, askedBy: [], asked: [], declinedBy: [] });

  const types = await typesSince(async () => {
    anna.close();
    await everythingDelivered();
  });

  expect(types).toEqual([]);
});

test("an unanswered Talk Request disappears for both after 30 seconds", async () => {
  const { players: [anna, ben], pass } = await tableOf("Anna", "Ben");
  await ask(anna, ben);
  await pass(29_999);
  expect(get(ben.talks).askedBy).toEqual([seatOf(anna)]);

  await pass(1);

  for (const player of [anna, ben]) {
    expect(get(player.talks)).toMatchObject({ askedBy: [], asked: [] });
  }
});

test("a second Talk Request to the same person only starts the 30 seconds of the first anew", async () => {
  const { players: [anna, ben], pass } = await tableOf("Anna", "Ben");
  await ask(anna, ben);
  await pass(20_000);
  await ask(anna, ben);
  await pass(29_999);
  expect(get(ben.talks).askedBy).toEqual([seatOf(anna)]);
  expect(get(anna.talks).asked).toEqual([seatOf(ben)]);

  await pass(1);

  expect(get(ben.talks).askedBy).toEqual([]);
});

test("a withdrawn Talk Request is gone at once, and accepting it afterwards changes nothing", async () => {
  const { players: [anna, ben] } = await tableOf("Anna", "Ben");
  await ask(anna, ben);

  await talk(anna, { type: "withdraw", to: seatOf(ben) });

  expect(get(anna.talks).asked).toEqual([]);
  expect(get(ben.talks).askedBy).toEqual([]);

  await answer(ben, anna, true);

  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(get(ben.talks).ownTalk).toBeUndefined();
});

test("whoever is declined learns it for 5 seconds, and nobody else does", async () => {
  const { players: [anna, ben, clara], pass } = await tableOf("Anna", "Ben", "Clara");
  await ask(anna, ben);

  await answer(ben, anna, false);

  expect(get(anna.talks).declinedBy).toEqual([seatOf(ben)]);
  expect(get(ben.talks).declinedBy).toEqual([]);
  expect(get(clara.talks).declinedBy).toEqual([]);
  await pass(4_999);
  expect(get(anna.talks).declinedBy).toEqual([seatOf(ben)]);

  await pass(1);

  expect(get(anna.talks).declinedBy).toEqual([]);
});

test("asking again drops the note that the first Talk Request was declined", async () => {
  const { players: [anna, ben] } = await tableOf("Anna", "Ben");
  await ask(anna, ben);
  await answer(ben, anna, false);

  await ask(anna, ben);

  expect(get(anna.talks)).toMatchObject({ asked: [seatOf(ben)], declinedBy: [] });
});

test("a Player whose page is gone leaves no note about a Talk Request behind", async () => {
  const { players: [anna, ben] } = await tableOf("Anna", "Ben");
  await ask(anna, ben);
  await answer(ben, anna, false);

  ben.close();
  await everythingDelivered();

  expect(get(anna.talks).declinedBy).toEqual([]);
});

test("an answer after the 30 seconds changes nothing, also while a timer is late", async () => {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const lateClock = clockWithLateTimers(clock, 60_000);
  const moderator = moderatorOf(room.host(), emptyGameStorage(), lateClock, media);
  const [anna, ben] = ["Anna", "Ben"].map((name) =>
    playerOf(room.join(), name, emptyPlayerStorage(), clock, media));
  await everythingDelivered();
  await admitEveryone(moderator);
  await ask(anna, ben);
  clock.advance(30_000);

  await answer(ben, anna, true);

  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(get(ben.talks)).toMatchObject({ askedBy: [] });
});

test("more than 10 Talk Requests of a Player in 10 seconds are ignored, leaving never", async () => {
  const { players: [anna, ben, clara], pass } = await tableOf("Anna", "Ben", "Clara");
  for (let count = 0; count < 10; count += 1) await ask(anna, ben);
  await answer(ben, anna, true);
  await talk(anna, { type: "leave" });
  expect(get(anna.talks).ownTalk).toBeUndefined();

  await pass(9_999);
  await ask(anna, clara);
  expect(get(clara.talks).askedBy).toEqual([]);

  await pass(1);
  await ask(anna, clara);
  expect(get(clara.talks).askedBy).toEqual([seatOf(anna)]);
});

test("the Moderator is asked and asks like a Player, and hears only those in the talk", async () => {
  const { anna, ben, moderator, media, sent } = await tableWithEverythingOn();

  await ask(anna, moderator);

  expect(get(moderator.talks).askedBy).toEqual([seatOf(anna)]);

  await answer(moderator, anna, true);

  expect(get(anna.talks).ownTalk?.people).toEqual([seatOf(anna), theModerator]);
  expect(arrivingAt(media, "Anna", "Moderator")).toEqual(sent.moderators);
  expect(arrivingAt(media, "Moderator", "Anna")).toEqual(sent.annas);
  expect(arrivingAt(media, "Ben", "Moderator")).toEqual(nothing);
  media.microphones.forEach(({ speak }) => speak(true));
  await everythingDelivered();
  expect(speakersFor(moderator).heard).toEqual([seatOf(anna)]);

  await ask(moderator, ben);
  await answer(ben, moderator, true);

  expect(peopleTalking(moderator)).toEqual([[seatOf(anna), theModerator, seatOf(ben)]]);
  expect(arrivingAt(media, "Ben", "Moderator")).toEqual(sent.moderators);
});

/** What the Moderator does to join the talk that this Player is in. */
function joinTalkOf(player: PlayerSession): TalkAction {
  const talk = get(player.talks).ownTalk;
  if (talk === undefined) throw new Error("in no talk");
  return { type: "join", talk: talk.id };
}

test("the Moderator joins a talk without asking, and hears only those who are shown them in it", async () => {
  const { players: [ben], moderator, room, media, clock } = await tableOf("Ben");
  const { room: line, hold, letThrough } = withheld(room.join(), "talks");
  const anna = playerOf(line, "Anna", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  for (const person of [moderator, ben, anna]) await turnOn(person, "camera", "microphone");
  await beginTalk(anna, ben);
  hold();

  await talk(moderator, joinTalkOf(ben));

  const people = [seatOf(anna), seatOf(ben), theModerator];
  expect(get(ben.talks).ownTalk?.people).toEqual(people);
  expect(get(moderator.talks).ownTalk?.people).toEqual(people);
  const [moderators, bens, annas] = media.cameras.map(({ picture }, index) =>
    ({ sound: media.microphones[index].sound, picture }));
  expect(arrivingAt(media, "Ben", "Moderator")).toEqual(moderators);
  expect(arrivingAt(media, "Moderator", "Ben")).toEqual(bens);
  expect(arrivingAt(media, "Moderator", "Anna")).toEqual(nothing);

  await letThrough();

  expect(get(anna.talks).ownTalk?.people).toEqual(people);
  expect(arrivingAt(media, "Moderator", "Anna")).toEqual(annas);
});

test("joining takes the Moderator out of their own talk and lets their open Talk Requests lapse", async () => {
  const table = await tableOfTwoInTalkAndTwoAtTable();
  const { moderator, anna, ben, clara, dora } = table;
  await beginTalk(moderator, clara);
  await ask(moderator, dora);
  const join = joinTalkOf(anna);

  await talk(moderator, join);

  const joined = [seatOf(anna), seatOf(ben), theModerator];
  expect(peopleTalking(moderator)).toEqual([joined, [seatOf(clara)]]);
  expect(get(dora.talks).askedBy).toEqual([]);

  await talk(anna, { type: "leave" });
  await talk(ben, { type: "leave" });
  await talk(moderator, join);

  expect(peopleTalking(moderator)).toEqual([[theModerator], [seatOf(clara)]]);
});

test("no Player can join a talk without asking, not even with a changed browser", async () => {
  const { anna, clara } = await tableOfTwoInTalkAndTwoAtTable();

  await talk(clara, joinTalkOf(anna));

  expect(get(clara.talks).ownTalk).toBeUndefined();
  expect(get(anna.talks).ownTalk?.people).toHaveLength(2);
});

const toNightfall = running.slice(0, 2);

/** Everyone has microphone and Camera on, and the first night has just begun. */
async function nightWithEverythingOn() {
  const table = await tableWithEverythingOn();
  for (const action of toNightfall) await act(table.moderator, action);
  return table;
}

test("by night the Moderator asks several Players, and each who accepts joins their talk", async () => {
  const { moderator, anna, ben, clara } = await nightWithEverythingOn();
  expect(get(moderator.talks)).toMatchObject({ mayAsk: true, running: [] });
  expect(get(moderator.talks).connected).toHaveLength(4);

  await ask(moderator, anna);
  await ask(moderator, ben);

  expect(get(moderator.talks).asked).toEqual([seatOf(anna), seatOf(ben)]);
  expect(get(anna.talks).askedBy).toEqual([theModerator]);

  await answer(anna, moderator, true);
  await answer(ben, moderator, true);

  const people = [theModerator, seatOf(anna), seatOf(ben)];
  expect(peopleTalking(moderator)).toEqual([people]);
  expect(get(anna.talks).ownTalk?.people).toEqual(people);
  expect(get(ben.talks).ownTalk?.people).toEqual(people);
  for (const player of [anna, ben, clara]) {
    expect(peopleTalking(player)).toBeUndefined();
    expect(get(player.talks)).toMatchObject({ mayAsk: false });
    expect(get(player.talks).connected).toBeUndefined();
  }
});

/** Where the others sit whose picture this person is shown, and whose microphone they know of. */
function shownTo(person: ModeratorSession | PlayerSession) {
  const others = get(person.mesh.others);
  const seats = (chosen: typeof others) => chosen.map(({ presence }) => presence.seat);
  return {
    pictures: seats(others.filter(({ picture }) => picture !== undefined)),
    microphonesOn: seats(others.filter(({ status }) => status?.microphoneOn === true)),
  };
}

test("by night those in the talk see each other and their microphones, while the table stays dark", async () => {
  const { moderator, anna, ben, media, sent } = await nightWithEverythingOn();
  expect(shownTo(anna)).toEqual({ pictures: [], microphonesOn: [] });

  await beginTalk(moderator, anna);

  expect(arrivingAt(media, "Anna", "Moderator")).toEqual(sent.moderators);
  expect(arrivingAt(media, "Moderator", "Anna")).toEqual(sent.annas);
  expect(arrivingAt(media, "Ben", "Moderator")).toEqual(nothing);
  expect(arrivingAt(media, "Ben", "Anna")).toEqual(nothing);
  expect(arrivingAt(media, "Moderator", "Ben")).toEqual({ ...nothing, sound: sent.bens.sound });
  expect(shownTo(anna)).toEqual({ pictures: [undefined], microphonesOn: [undefined] });
  expect(shownTo(moderator).pictures).toEqual([seatOf(anna)]);
  expect(shownTo(ben)).toEqual({ pictures: [], microphonesOn: [] });
  expect(get(anna.mesh.own)).toMatchObject({ picture: sent.annas.picture, unseen: false });
  expect(get(ben.mesh.own)).toMatchObject({ picture: undefined, unseen: true });
  expect([moderator, anna].map((person) => get(person.mesh.camerasHidden))).toEqual([true, true]);

  await talk(anna, { type: "leave" });

  expect(shownTo(anna)).toEqual({ pictures: [], microphonesOn: [] });
  expect(get(anna.mesh.own)).toMatchObject({ picture: undefined, unseen: true });
});

test("by night a Player leaves the talk alone, and when the Moderator leaves all are at the table", async () => {
  const { moderator, anna, ben, clara } = await nightWithEverythingOn();
  await beginTalk(moderator, anna);
  await beginTalk(moderator, ben);
  await ask(moderator, clara);

  await talk(anna, { type: "leave" });

  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(peopleTalking(moderator)).toEqual([[theModerator, seatOf(ben)]]);
  expect(get(clara.talks).askedBy).toEqual([theModerator]);

  await talk(moderator, { type: "leave" });

  expect(peopleTalking(moderator)).toEqual([]);
  expect(get(ben.talks).ownTalk).toBeUndefined();
  expect(get(clara.talks).askedBy).toEqual([]);
});

test.each([
  { event: "the morning", action: { type: "nextPhase" } },
  { event: "a winner", action: winner },
  { event: "a new game", action: { type: "newGame" } },
] satisfies { event: string; action: TableAction }[])(
  "$event ends the talk of the night and the open Talk Requests of the Moderator",
  async ({ action }) => {
    const { moderator, players: [anna, ben] } = await tableOf("Anna", "Ben");
    for (const before of toNightfall) await act(moderator, before);
    await beginTalk(moderator, anna);
    await ask(moderator, ben);

    await act(moderator, action);

    expect(get(moderator.talks).ownTalk).toBeUndefined();
    expect(get(anna.talks).ownTalk).toBeUndefined();
    expect(get(ben.talks).askedBy).toEqual([]);
  },
);

/**
 * Records from now on all that Clara is sent: every message over the game connection, with the
 * Seats named for their Players, and every status over the direct connections.
 */
function recordingWhatClaraGets(table: Awaited<ReturnType<typeof tableWithRecordedClara>>) {
  const { anna, ben, clara, media, received } = table;
  const senders = ["Moderator", "Anna", "Ben"];
  const toldBy = (sender: string) => media.arriving("Clara", sender)?.told ?? [];
  const toldBefore = senders.map((sender) => toldBy(sender).length);
  received.length = 0;
  return () => {
    const seated = [[anna, "Anna"], [ben, "Ben"], [clara, "Clara"]] as const;
    const written = JSON.stringify(received);
    const named = seated.reduce(
      (text, [player, name]) => text.replaceAll(seatOf(player), name), written,
    );
    const statuses = senders.map((sender, index) => toldBy(sender).slice(toldBefore[index]));
    return { messages: JSON.parse(named) as ModeratorMessage[], statuses };
  };
}

/**
 * All that Clara is sent from nightfall until the morning. With or without the talks, the same
 * devices are turned on and off and the same time passes.
 */
async function nightAsSentToClara(withTalks: boolean) {
  const table = await tableWithRecordedClara();
  const { moderator, anna, ben, media, pass } = table;
  await turnOn(moderator, "camera", "microphone");
  for (const action of toNightfall) await act(moderator, action);
  const recorded = recordingWhatClaraGets(table);
  const inTalks = async (step: () => unknown) => {
    if (withTalks) await step();
  };
  const speak = async (isSpeaking: boolean) => {
    await inTalks(() => media.microphones.slice(0, 2).forEach((one) => one.speak(isSpeaking)));
    await pass(1_000);
  };
  /** The Moderator and Anna, whose microphone is the latest one, say a word. */
  const sayAWord = () => [media.microphones[0], media.microphones.at(-1)].forEach((one) => {
    one?.speak(true);
    one?.speak(false);
  });

  await inTalks(async () => {
    await beginTalk(moderator, anna);
    await ask(moderator, ben);
    await answer(ben, moderator, false);
  });
  await pass(5_000);
  await turnOn(anna, "camera", "microphone");
  await turnOn(ben, "microphone");
  await speak(true);
  await speak(false);
  await inTalks(() => ask(moderator, ben));
  await pass(30_000);
  anna.mesh.turnMicrophone(false);
  await turnOn(anna, "microphone");
  await inTalks(async () => {
    await beginTalk(moderator, ben);
    expect(peopleTalking(moderator)).toEqual([[theModerator, seatOf(anna), seatOf(ben)]]);
    sayAWord();
    await talk(anna, { type: "leave" });
    await talk(moderator, { type: "leave" });
    await beginTalk(moderator, anna);
    sayAWord();
  });
  await act(moderator, { type: "nextPhase" });
  await pass(1_000);
  return recorded();
}

test("by night nothing sent to a Player outside tells of a talk, neither what nor how often", async () => {
  const quiet = await nightAsSentToClara(false);

  const withTalks = await nightAsSentToClara(true);

  expect(quiet.messages.map(({ type }) => type)).toEqual(["talks", "view"]);
  expect(quiet.statuses.map((told) => told.length)).not.toContain(0);
  expect(withTalks).toEqual(quiet);
});

/** A voice without a pause, which the meter of the microphone reports again and again. */
async function goOnSpeaking(
  microphone: InMemoryMicrophone, pass: (milliseconds: number) => Promise<void>, duration: number,
) {
  const reportEvery = 50;
  for (let spoken = 0; spoken < duration; spoken += reportEvery) {
    microphone.speak(true);
    await pass(reportEvery);
  }
}

/**
 * All that Clara is sent from nightfall until after the night, which ends while this person speaks:
 * in a talk, or else at the table only once it is over.
 */
async function nightEndAsSentToClara(
  withTalk: boolean, speaker: "Moderator" | "Anna", ending: TableAction,
) {
  const table = await tableWithRecordedClara();
  const { moderator, anna, media, pass } = table;
  await turnOn(moderator, "microphone");
  await turnOn(anna, "microphone");
  for (const action of toNightfall) await act(moderator, action);
  const recorded = recordingWhatClaraGets(table);
  const voice = media.microphones[speaker === "Moderator" ? 0 : 1];
  if (withTalk) {
    await beginTalk(moderator, anna);
    await goOnSpeaking(voice, pass, 100);
  } else {
    await pass(100);
  }

  await act(moderator, ending);
  await goOnSpeaking(voice, pass, 1_000);
  return recorded();
}

test.each([
  { speaker: "Moderator", end: "the morning", ending: { type: "nextPhase" } },
  { speaker: "Moderator", end: "a winner", ending: winner },
  { speaker: "Anna", end: "the morning", ending: { type: "nextPhase" } },
  { speaker: "Anna", end: "a winner", ending: winner },
] satisfies { speaker: "Moderator" | "Anna"; end: string; ending: TableAction }[])(
  "$end while $speaker speaks in a talk tells those outside nothing that a quiet night does not",
  async ({ speaker, ending }) => {
    const quiet = await nightEndAsSentToClara(false, speaker, ending);

    const withTalk = await nightEndAsSentToClara(true, speaker, ending);

    expect(quiet.statuses.flat().filter(({ speaking }) => speaking)).toHaveLength(1);
    expect(withTalk).toEqual(quiet);
  },
);

test("what the meter still reports from a talk is never told to the table", async () => {
  const { anna, ben, media, pass } = await tableWithEverythingOn();
  const [, annasMicrophone] = media.microphones;
  await beginTalk(anna, ben);
  await goOnSpeaking(annasMicrophone, pass, 100);
  const told = () => media.arriving("Clara", "Anna")?.told ?? [];
  const toldBefore = told().length;

  await talk(anna, { type: "leave" });
  await goOnSpeaking(annasMicrophone, pass, 100);
  await beginTalk(anna, ben);
  await talk(anna, { type: "leave" });
  await goOnSpeaking(annasMicrophone, pass, 150);
  annasMicrophone?.speak(false);
  await pass(1_000);

  const since = told().slice(toldBefore);
  expect(since).not.toEqual([]);
  expect(since.filter(({ speaking }) => speaking)).toEqual([]);
});

test("a voice that goes on after a talk is soon told to the table, without a pause", async () => {
  const { anna, ben, clara, media, pass } = await tableWithEverythingOn();
  const [, annasMicrophone] = media.microphones;
  await beginTalk(anna, ben);
  await goOnSpeaking(annasMicrophone, pass, 100);

  await talk(anna, { type: "leave" });
  await goOnSpeaking(annasMicrophone, pass, 300);

  expect(speakersFor(clara).lit).toEqual([seatOf(anna)]);
});

/** A network in which the direct statuses that arrive wait while the test holds them back. */
function statusesHeldBack(media: InMemoryNetwork) {
  let held: (() => void)[] | undefined;
  const adaptersOf: InMemoryNetwork["adaptersOf"] = (person) => {
    const adapters = media.adaptersOf(person);
    const connect: ConnectMedia = (...options) => {
      const link = adapters.connect(...options);
      const onStatus: MediaLink["onStatus"] = (listener) => link.onStatus((status) => {
        if (held === undefined) {
          listener(status);
        } else {
          held.push(() => listener(status));
        }
      });
      return { ...link, onStatus };
    };
    return { ...adapters, connect };
  };
  const hold = () => {
    held = [];
  };
  return { network: { adaptersOf }, hold };
}

/**
 * Anna talks with the Moderator by night, with her microphone on, and Clara is outside. What
 * reaches Anna's page can be kept back: over the game connection, and over the direct ones.
 */
async function nightTalkWithLaggingAnna(...types: ModeratorMessage["type"][]) {
  const { moderator, room, media, clock, pass } = await tableOf("Clara");
  const { room: line, hold, letThrough } = withheld(room.join(), ...types);
  const { network, hold: holdStatuses } = statusesHeldBack(media);
  const anna = playerOf(line, "Anna", emptyPlayerStorage(), clock, network);
  await everythingDelivered();
  await admitEveryone(moderator);
  await turnOn(anna, "microphone");
  for (const action of toNightfall) await act(moderator, action);
  await beginTalk(moderator, anna);
  return { moderator, anna, media, pass, hold, letThrough, holdStatuses };
}

test("the morning told directly takes a page out of its talk, on the screen as in what it sends, while the game connection lags", async () => {
  const { moderator, anna, media, hold, letThrough } = await nightTalkWithLaggingAnna("talks", "view");
  hold();

  await act(moderator, { type: "nextPhase" });

  expect(get(anna.talks)).toEqual(nothingOfTalks);
  expect(arrivingAt(media, "Clara", "Anna").sound).toBe(media.microphones[0]?.sound);

  await letThrough();

  expect(get(anna.talks)).toMatchObject({ mayAsk: true, running: [] });
});

test("nobody outside is told that a Player speaks by night, when the news that the talk is over comes first", async () => {
  const { moderator, anna, media, pass, hold, holdStatuses } = await nightTalkWithLaggingAnna("view");
  const told = () => media.arriving("Clara", "Anna")?.told ?? [];
  const toldBefore = told().length;
  hold();
  holdStatuses();

  await act(moderator, { type: "nextPhase" });
  expect(get(anna.talks).ownTalk).toBeUndefined();
  await goOnSpeaking(media.microphones[0], pass, 300);

  const since = told().slice(toldBefore);
  expect(since.at(-1)).toMatchObject({ speaking: true });
  expect(since.filter(({ camerasHidden }) => camerasHidden)).toEqual([]);
});
