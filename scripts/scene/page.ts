// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

// In the order of main.ts, because of two rules of the same weight the later one counts.
import "../../src/ui/App.svelte";
import "../../src/ui/fonts/fonts.css";
import "../../src/ui/base.css";
import "../../src/ui/clearing.css";
import { flushSync, mount } from "svelte";
import { inMemoryRoom } from "../../src/connection/inMemoryRoom.fixtures";
import { islandPair } from "../../src/content/testing/islandContent";
import {
  castVote, emptyGameStorage, emptyPlayerStorage, moderatorName, moderatorOf, moveHand, playerOf,
  seatEveryone, sharedMedia,
} from "../../src/session/sessions.fixtures";
import { systemClock } from "../../src/shared/clock";
import { everythingDelivered } from "../../src/shared/fakeClock.fixtures";
import JoinedScreen from "../../src/ui/join/JoinedScreen.svelte";
import ModeratorScreen from "../../src/ui/moderator/ModeratorScreen.svelte";
import { nextStepTexts } from "../../src/ui/moderator/nextStepTexts";
import { rememberedVotePace } from "../../src/ui/moderator/votePaceSetting";

interface Scene {
  readonly viewer: "moderator" | "player";
  /** With `hands` everyone wants to speak in a Nomination, before its Vote. */
  readonly moment: "day" | "night" | "hands" | "vote" | "timer";
  readonly seatCount: number;
}

const names = [
  "Anna", "Ben", "Clara", "Maximilian-Alexander", "Dora", "Emil", "Wilhelmina Charlotte", "Finn",
  "Greta", "Hugo", "Ida", "Jonas",
];

/** The in-memory media have no streams that a browser would take or play. */
function takeNoStreams() {
  Object.defineProperty(HTMLMediaElement.prototype, "srcObject", {
    get: () => null,
    set: () => {},
  });
  HTMLMediaElement.prototype.play = () => Promise.resolve();
}

async function playedRoom({ moment, seatCount }: Scene) {
  const room = inMemoryRoom();
  const storage = emptyGameStorage();
  const hosted = room.host();
  const moderator = moderatorOf(hosted, storage, systemClock);
  const players = Array.from({ length: seatCount }, (_, index) => {
    const name = names[index % names.length];
    const joined = room.join();
    const kept = emptyPlayerStorage();
    return playerOf(joined, name, kept, systemClock);
  });
  await everythingDelivered();
  const seats = seatEveryone(moderator);

  const { rulebook, roleSet } = islandPair();
  moderator.act({ type: "chooseGame", rulebook, roleSet });
  const roles = seats.map((_, index) => roleSet.roles[index % roleSet.roles.length].id);
  moderator.act({ type: "dealRoles", roles });
  moderator.act({ type: "showRoles" });
  const marked = seats[0];
  const marker = roleSet.roles.flatMap((role) => role.markers)[0];
  moderator.act({ type: "placeMarker", seat: marked, marker });
  if (moment !== "night") {
    moderator.act({ type: "nextPhase" });
    const dead = seats[Math.floor(seats.length / 2)];
    moderator.act({ type: "changeLife", seat: dead, life: "dead" });
  }
  if (moment === "hands" || moment === "vote") {
    const [nominator, nominee = nominator] = seats;
    moderator.act({ type: "nominate", nominator, nominee });
  }
  if (moment === "hands") {
    // whoever has not seen the table yet cannot act
    await everythingDelivered();
    [moderator, ...players].forEach((person) => moveHand(person, true));
  }
  if (moment === "timer") {
    const message =
      "Come back to the table, then everyone may nominate and we vote before the night";
    moderator.act({ type: "startTimer", minutes: 5, message });
  }
  await everythingDelivered();
  return { room, storage, moderator, players };
}

type PlayedRoom = Awaited<ReturnType<typeof playedRoom>>;

/** The Moderator's page is opened anew, as after a reload, and the Players return to it. */
async function showModerator({ room, storage, moderator }: PlayedRoom, { moment }: Scene) {
  moderator.close();
  const hosted = room.host();
  const media = sharedMedia.adaptersOf(moderatorName);
  const props = { room: hosted, storage, media, onleave: () => {} };
  mount(ModeratorScreen, { target: document.body, props });
  await everythingDelivered();
  if (moment === "vote") {
    const buttons = [...document.querySelectorAll<HTMLButtonElement>("main button")];
    const start = buttons.find((button) => button.textContent.includes(nextStepTexts.startVote.en));
    start!.click();
  }
}

async function showPlayer({ moderator, players }: PlayedRoom, { moment }: Scene) {
  const session = players.at(-1)!;
  mount(JoinedScreen, { target: document.body, props: { session } });
  if (moment === "vote") {
    const pace = rememberedVotePace();
    moderator.act({ type: "startVote", pace });
  }
  await everythingDelivered();
}

/** Past the countdown of 3 seconds, with the Pointer on its way and not yet at its end. */
function pointerUnderWay(seatCount: number) {
  const seatsPassed = Math.min(seatCount, 3) - 0.5;
  return 3_000 + seatsPassed * rememberedVotePace();
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/** Asked by scene.js; the page shows the scene once this has resolved. */
export async function show(scene: Scene): Promise<void> {
  takeNoStreams();
  // ahead of everything, because a Vote that has started does not wait for them
  const fontsLoaded = [...document.fonts].map((font) => font.load());
  await Promise.all(fontsLoaded);
  const played = await playedRoom(scene);
  const showScreen = scene.viewer === "moderator" ? showModerator : showPlayer;
  await showScreen(played, scene);
  flushSync();
  const isVote = scene.moment === "vote";
  if (isVote) {
    await everythingDelivered();
    const voters = played.players.filter((_, index) => index % 2 === 0);
    voters.forEach((player) => castVote(player, true));
  }
  // otherwise only for what the table does once it knows its size
  const wait = isVote ? pointerUnderWay(scene.seatCount) : 500;
  await sleep(wait);
}
