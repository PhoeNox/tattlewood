// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { JoinedRoom, PeerLink } from "../connection/room";
import { inMemoryMedia, type InMemoryMedia } from "../media/inMemoryMedia.fixtures";
import { RETRY_PAUSE_MS } from "../media/steadyLink";
import {
  act, admitEveryone, cuttable, nameAt, showRoles, tableOf, turnOn, withLinksOf,
} from "./mediaTable.fixtures";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import {
  emptyGameStorage, emptyPlayerStorage, everythingDelivered, fakeClock, moderatorOf, playerOf,
} from "./sessions.fixtures";

type Person = ModeratorSession | PlayerSession;

/** Whose Camera this person sees, by name. */
function camerasSeenBy(person: Person, moderator: ModeratorSession) {
  const seen = get(person.mesh.others).filter(({ picture }) => picture !== undefined);
  return seen.map(({ presence }) => nameAt(presence.seat, moderator)).sort();
}

async function turnCamera(person: Person, on: boolean) {
  person.mesh.turnCamera(on);
  await everythingDelivered();
}

async function tableWithCameras() {
  const table = await tableOf("Anna", "Ben");
  const { moderator, players } = table;
  for (const person of [moderator, ...players]) await turnCamera(person, true);
  return table;
}

test("no Camera is sent or seen at night, the Moderator's included, and they return in the morning", async () => {
  const { moderator, players: [anna, ben], media } = await tableWithCameras();
  expect(camerasSeenBy(moderator, moderator)).toEqual(["Anna", "Ben"]);

  await showRoles(moderator);

  expect(get(moderator.game).phase).toEqual({ kind: "night", number: 1 });
  [moderator, anna, ben].forEach((person) => {
    expect(camerasSeenBy(person, moderator)).toEqual([]);
  });
  expect(media.picturesReceived()).toEqual([]);

  await act(moderator, { type: "nextPhase" });

  expect(camerasSeenBy(moderator, moderator)).toEqual(["Anna", "Ben"]);
  expect(camerasSeenBy(anna, moderator)).toEqual(["Ben", "Moderator"]);
  expect(camerasSeenBy(ben, moderator)).toEqual(["Anna", "Moderator"]);
});

test("a night counts only once the Roles are shown, also when showing them begins the first night", async () => {
  const { moderator, players: [anna] } = await tableWithCameras();

  await act(moderator, { type: "chooseGame", ...islandPair() });
  expect(get(moderator.game).phase).toEqual({ kind: "night", number: 1 });
  expect(camerasSeenBy(anna, moderator)).toEqual(["Ben", "Moderator"]);

  await act(moderator, { type: "dealRoles", roles: ["net-mender", "lantern-thief"] });
  expect(camerasSeenBy(anna, moderator)).toEqual(["Ben", "Moderator"]);
  expect(get(anna.mesh.camerasHidden)).toBe(false);
});

test("the Cameras return at night once a winner is entered, and go again when it is taken back", async () => {
  const { moderator, players: [anna], media } = await tableWithCameras();
  await showRoles(moderator);

  await act(moderator, { type: "chooseWinner", team: "islanders" });
  expect(camerasSeenBy(anna, moderator)).toEqual(["Ben", "Moderator"]);
  expect(camerasSeenBy(moderator, moderator)).toEqual(["Anna", "Ben"]);

  await act(moderator, { type: "chooseWinner", team: undefined });
  expect(camerasSeenBy(anna, moderator)).toEqual([]);
  expect(media.picturesReceived()).toEqual([]);
});

test("the camera device stays on at night, and the owner is told that nobody sees it", async () => {
  const { moderator, players: [anna], media } = await tableWithCameras();

  await showRoles(moderator);

  expect(get(anna.mesh.own)).toMatchObject({ takesPart: true, camera: "on", unseen: true });
  expect(get(anna.mesh.camerasHidden)).toBe(true);
  expect(get(moderator.mesh.camerasHidden)).toBe(true);
  expect(media.cameras.map(({ isReleased }) => isReleased)).toEqual([false, false, false]);
});

test("a Camera turned on at night sends nothing until the morning, one turned off stays off", async () => {
  const { moderator, players: [anna, ben], media } = await tableWithCameras();
  await showRoles(moderator);

  await turnCamera(anna, false);
  await turnCamera(ben, false);
  await turnCamera(ben, true);
  expect([anna, ben].map((player) => get(player.mesh.own).unseen)).toEqual([false, true]);
  expect(camerasSeenBy(moderator, moderator)).toEqual([]);
  expect(media.picturesReceived()).toEqual([]);

  await act(moderator, { type: "nextPhase" });

  expect(get(ben.mesh.own).unseen).toBe(false);
  expect(camerasSeenBy(moderator, moderator)).toEqual(["Ben"]);
  expect(camerasSeenBy(ben, moderator)).toEqual(["Moderator"]);
  expect(get(anna.mesh.own).camera).toBe("off");
});

/** A Player whose views wait until the test lets them through, while all else arrives. */
function viewsHeldBack(room: JoinedRoom) {
  let isHeld = true;
  const held: (() => void)[] = [];
  const connect = async () => {
    const link = await room.connect();
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      if (isHeld && text.includes('"type":"view"')) {
        held.push(() => listener(text));
      } else {
        listener(text);
      }
    });
    return { ...link, onMessage };
  };
  const letThrough = () => {
    isHeld = false;
    held.splice(0).forEach((deliver) => deliver());
  };
  return { room: { ...room, connect }, letThrough };
}

test("a Player admitted at night neither sends nor receives a picture before the first view, and asks for no device", async () => {
  const { moderator, room, media, clock, pass } = await tableWithCameras();
  await showRoles(moderator);
  const line = viewsHeldBack(room.join());
  const clara = playerOf(line.room, "Clara", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  await pass(0);

  expect(get(clara.view)).toBeUndefined();
  expect(get(clara.mesh.own)).toMatchObject({ takesPart: true, camera: "off", microphone: "off" });
  expect(get(clara.mesh.others).map(({ connection }) => connection))
    .toEqual(["connected", "connected", "connected"]);
  expect(camerasSeenBy(clara, moderator)).toEqual([]);
  expect(media.picturesReceived()).toEqual([]);
  expect([media.cameras.length, media.microphones.length]).toEqual([3, 0]);

  line.letThrough();
  await everythingDelivered();

  expect(get(clara.mesh.camerasHidden)).toBe(true);
  expect(media.picturesReceived()).toEqual([]);
});

/** Clara has her Camera on and a game connection that the test can cut. */
async function tableWithClara() {
  const table = await tableWithCameras();
  const { moderator, room, media, clock } = table;
  const line = cuttable(room.join());
  const clara = playerOf(line.room, "Clara", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  await turnCamera(clara, true);
  expect(camerasSeenBy(moderator, moderator)).toContain("Clara");
  return { ...table, clara, cut: line.cut };
}

test("a Player whose game connection is down at nightfall stops sending once the Moderator's direct connection says so", async () => {
  const { moderator, media, clara, cut } = await tableWithClara();

  cut();
  await showRoles(moderator);

  expect(get(clara.mesh.camerasHidden)).toBe(true);
  expect(camerasSeenBy(clara, moderator)).toEqual([]);
  expect(media.picturesReceived()).toEqual([]);
});

test.each(["the direct connection to the Moderator breaks", "the Moderator reloads"])(
  "a Player who knows of the night only from the Moderator's direct status keeps hiding when %s",
  async (trouble) => {
    const { moderator, media, clara, cut, host, pass } = await tableWithClara();
    cut();
    await showRoles(moderator);

    if (trouble === "the Moderator reloads") {
      moderator.close();
      host();
    } else {
      media.breakLinks();
    }
    await pass(0);
    expect(get(clara.mesh.camerasHidden)).toBe(true);
    await pass(RETRY_PAUSE_MS);

    expect(get(clara.mesh.camerasHidden)).toBe(true);
    expect(media.picturesReceived()).toEqual([]);
  },
);

/** What this person was told last by the other one, before the page filters it. */
function lastTold(media: InMemoryMedia, at: string, from: string) {
  return media.arriving(at, from)?.told.at(-1);
}

test.each([
  { when: "in the morning", action: { type: "nextPhase" } },
  { when: "once a winner is entered", action: { type: "chooseWinner", team: "islanders" } },
] as const)(
  "a Player whose game connection is down since the night gets Cameras and microphones back $when",
  async ({ action }) => {
    const { moderator, media, clara, cut } = await tableWithClara();
    await showRoles(moderator);
    cut();
    expect(get(clara.mesh.camerasHidden)).toBe(true);

    await act(moderator, action);

    const byDay = { microphoneOn: false, sendsPicture: true, speaking: false, camerasHidden: false };
    expect(get(clara.mesh.camerasHidden)).toBe(false);
    expect(camerasSeenBy(moderator, moderator)).toContain("Clara");
    expect(lastTold(media, "Anna", "Clara")).toEqual(byDay);
    expect(lastTold(media, "Clara", "Anna")).toEqual(byDay);
    expect(lastTold(media, "Clara", "Moderator")).toEqual(byDay);
  },
);

test("by night no page tells a Player whose microphone or Camera is on, not even that it was turned on, while the Moderator is told of the microphone", async () => {
  const { moderator, players: [anna], media } = await tableOf("Anna", "Ben");
  await showRoles(moderator);
  const toldToBen = () => ["Anna", "Moderator"].map((from) => media.arriving("Ben", from)?.told);
  const toldBefore = structuredClone(toldToBen());
  expect(lastTold(media, "Moderator", "Anna")).toMatchObject({ microphoneOn: false });

  await turnOn(anna, "camera", "microphone");
  await turnOn(moderator, "camera", "microphone");

  expect(toldToBen()).toEqual(toldBefore);
  const byNight = { sendsPicture: false, speaking: false, camerasHidden: true };
  expect(lastTold(media, "Ben", "Anna")).toEqual(byNight);
  expect(lastTold(media, "Ben", "Moderator")).toEqual(byNight);
  expect(lastTold(media, "Moderator", "Anna")).toEqual({ ...byNight, microphoneOn: true });
  expect(media.arriving("Ben", "Anna")).toMatchObject({
    sound: media.microphones[0].sound, picture: undefined,
  });

  await act(moderator, { type: "nextPhase" });

  const byDay = { microphoneOn: true, sendsPicture: true, speaking: false, camerasHidden: false };
  expect(lastTold(media, "Ben", "Anna")).toEqual(byDay);
  expect(lastTold(media, "Ben", "Moderator")).toEqual(byDay);
});

/** A Moderator whose browser says anything about the night to everyone it is connected with. */
async function tellingModerator() {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const { links, network } = withLinksOf(media);
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock, network);
  const clara = playerOf(room.join(), "Clara", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  const tell = (camerasHidden: boolean) =>
    links.forEach((link) => link.tell({ sendsPicture: false, speaking: false, camerasHidden }));
  return { moderator, clara, tell };
}

test("what the Moderator told last counts, also when a view repeats what an earlier one said", async () => {
  const { moderator, clara, tell } = await tellingModerator();
  await showRoles(moderator);
  expect(get(clara.mesh.camerasHidden)).toBe(true);

  tell(false);
  expect(get(clara.mesh.camerasHidden)).toBe(false);

  await act(moderator, { type: "changeLife", seat: get(moderator.game).seats[0].id, life: "dead" });
  expect(get(clara.mesh.camerasHidden)).toBe(true);
});
