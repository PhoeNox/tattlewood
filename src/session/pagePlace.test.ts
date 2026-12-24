// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { fakeMesh } from "../media/fakeMesh.fixtures";
import type { GameFacts } from "../media/gameFacts";
import type { OtherMedia, OwnPlace } from "../media/mesh";
import { theModerator } from "../table/person";
import { nothingOfTalks, type TalksView } from "../talk/talksView";
import { openPagePlace } from "./pagePlace";

const day: GameFacts = { camerasHidden: false, seatCount: 3, ownSeat: "anna" };
const night: GameFacts = { ...day, camerasHidden: true };
const nobodyTalksByDay: TalksView = {
  ...nothingOfTalks, camerasHidden: false, mayAsk: true, running: [], connected: [],
};
const atTableByNight: TalksView = { ...nothingOfTalks, camerasHidden: true };
const ownTalk = { id: "talk", people: ["anna", theModerator], separatedFrom: [] };
const reached = new Set(ownTalk.people);
const inTalkByDay: TalksView = { ...nobodyTalksByDay, ownTalk };
const inTalkByNight: TalksView = { ...atTableByNight, ownTalk };

/** The page of Anna, and every place that its mesh is told. */
function pageOfAnna() {
  const mesh = fakeMesh();
  const places: OwnPlace[] = [];
  const followPlace = (place: OwnPlace) => places.push(place);
  const page = openPagePlace({ ...mesh, followPlace });
  const presence = { id: "page of the Moderator" };
  /** What the Moderator's page says over the direct connection. */
  const tellDirectly = (camerasHidden: boolean) => {
    const status = { sendsPicture: false, speaking: false, camerasHidden };
    const other: OtherMedia = { connection: "connected", presence, status };
    mesh.others.set([other]);
  };
  const loseDirectConnection = () => {
    const other: OtherMedia = { connection: "failed", presence };
    mesh.others.set([other]);
  };
  return { page, places, tellDirectly, loseDirectConnection };
}

const morning = { before: inTalkByNight, after: nobodyTalksByDay, facts: { from: night, to: day } };
const nightfall = { before: inTalkByDay, after: atTableByNight, facts: { from: day, to: night } };
const orders = [
  ["talks", "game", "direct"], ["talks", "direct", "game"], ["game", "talks", "direct"],
  ["game", "direct", "talks"], ["direct", "talks", "game"], ["direct", "game", "talks"],
] as const;

test.each(orders.flatMap((order) => [
  { ...morning, change: "the morning", order }, { ...nightfall, change: "nightfall", order },
]))("$change takes a page out of its talk in one step when told in the order $order", (
  { before, after, facts, order },
) => {
  const { page, places, tellDirectly } = pageOfAnna();
  page.followGame(facts.from);
  tellDirectly(facts.from.camerasHidden);
  page.followTalks(before);
  const talk = { size: 2, reached };
  expect(places.at(-1)).toEqual({ ...facts.from, talk });
  places.length = 0;
  const tell = {
    talks: () => page.followTalks(after),
    game: () => page.followGame(facts.to),
    direct: () => tellDirectly(facts.to.camerasHidden),
  };

  order.forEach((news) => {
    tell[news]();
    expect(get(page.talks).ownTalk).toBeUndefined();
  });

  expect(places).not.toEqual([]);
  places.forEach((place) => expect(place).toEqual(facts.to));
  expect(get(page.talks)).toEqual(after);
});

test("news of the talks from before the morning neither brings a page back into its talk nor hides Cameras again", () => {
  const { page, places, tellDirectly } = pageOfAnna();
  page.followGame(night);
  page.followTalks(inTalkByNight);
  tellDirectly(false);
  places.length = 0;

  const joinedByBen = { ...ownTalk, people: [...ownTalk.people, "ben"] };
  page.followTalks({ ...inTalkByNight, ownTalk: joinedByBen });
  page.followTalks({ ...atTableByNight, askedBy: [theModerator] });

  places.forEach((place) => expect(place).toEqual(day));
  expect(get(page.talks)).toEqual(nothingOfTalks);
});

test("news of the talks from before nightfall shows no Cameras again", () => {
  const { page, places, tellDirectly } = pageOfAnna();
  page.followGame(day);
  page.followTalks(inTalkByDay);
  tellDirectly(true);
  places.length = 0;

  page.followTalks(nobodyTalksByDay);

  places.forEach((place) => expect(place).toEqual(night));
  expect(get(page.talks)).toEqual(nothingOfTalks);
});

const lateNews = [
  { change: "the morning", before: inTalkByNight, facts: morning.facts },
  { change: "nightfall", before: inTalkByDay, facts: nightfall.facts },
];

test.each(lateNews)("after $change was told directly, a late view of the game brings no page back into its talk", (
  { before, facts },
) => {
  const { page, places, tellDirectly } = pageOfAnna();
  page.followGame(facts.from);
  page.followTalks(before);
  tellDirectly(facts.to.camerasHidden);
  places.length = 0;

  page.followGame(facts.from);

  expect(places).toEqual([facts.from]);
  expect(get(page.talks).ownTalk).toBeUndefined();
});

test.each(lateNews)("a talk that ended with $change does not run again when the direct status changes back", (
  { before, facts },
) => {
  const { page, places, tellDirectly } = pageOfAnna();
  page.followGame(facts.from);
  page.followTalks(before);
  tellDirectly(facts.to.camerasHidden);

  tellDirectly(facts.from.camerasHidden);

  expect(places.at(-1)).toEqual(facts.from);
  expect(get(page.talks)).toEqual(nothingOfTalks);
});

test("a page that a late direct status took out of a running talk is in it again with the next news of game and talk", () => {
  const { page, places, tellDirectly } = pageOfAnna();
  page.followGame(day);
  page.followTalks(inTalkByDay);
  tellDirectly(true);
  const inTalk = { ...day, talk: { size: 2, reached } };

  page.followGame(day);
  page.followTalks(inTalkByDay);
  expect(places.at(-1)).toEqual(inTalk);
  tellDirectly(false);

  expect(places.at(-1)).toEqual(inTalk);
});

test("a late direct status hides what is told of the talks, a talk that has just begun included, only until the next one", () => {
  const { page, tellDirectly } = pageOfAnna();
  page.followGame(day);
  page.followTalks(nobodyTalksByDay);
  tellDirectly(true);
  tellDirectly(false);
  expect(get(page.talks)).toEqual(nobodyTalksByDay);
  tellDirectly(true);

  page.followTalks(inTalkByDay);
  tellDirectly(false);

  expect(get(page.talks)).toEqual(inTalkByDay);
});

test("what a late direct status hides of the talks is shown as soon as the direct connection is lost, and so is all that follows", () => {
  const { page, tellDirectly, loseDirectConnection } = pageOfAnna();
  page.followGame(night);
  page.followGame(day);
  tellDirectly(true);
  page.followTalks(nobodyTalksByDay);
  expect(get(page.talks)).toEqual(nothingOfTalks);

  loseDirectConnection();
  expect(get(page.talks)).toEqual(nobodyTalksByDay);
  page.followTalks(inTalkByDay);

  expect(get(page.talks)).toEqual(inTalkByDay);
});

test("a talk told of after a late direct status was lost goes on when the game is told again", () => {
  const { page, places, tellDirectly, loseDirectConnection } = pageOfAnna();
  page.followGame(day);
  tellDirectly(true);
  loseDirectConnection();
  page.followTalks(inTalkByDay);

  page.followGame(day);

  expect(places.at(-1)).toEqual({ ...day, talk: { size: 2, reached } });
  expect(get(page.talks)).toEqual(inTalkByDay);
});

test("a game that is told again unchanged counts anew against what the Moderator told directly since", () => {
  const { page, places, tellDirectly } = pageOfAnna();
  page.followGame(night);
  tellDirectly(false);
  expect(places.at(-1)).toEqual(day);

  page.followGame(night);

  expect(places.at(-1)).toEqual(night);
});

test("talks that do not say whether it is night leave that as it is", () => {
  const { page, places } = pageOfAnna();
  page.followGame(night);

  page.followTalks({ ...nothingOfTalks, ownTalk });
  expect(places.at(-1)).toEqual({ ...night, talk: { size: 2, reached } });
  page.followTalks(nothingOfTalks);

  expect(places.at(-1)).toEqual(night);
});
