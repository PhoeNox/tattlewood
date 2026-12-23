// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { islandPair } from "../content/testing/islandContent";
import type { PlayerSession } from "./playerSession";
import {
  emptyGameStorage, emptyPlayerStorage, everythingDelivered, fakeClock, helloOf, moderatorOf,
  playerOf,
} from "./sessions.fixtures";

async function tableOfAnna() {
  const room = inMemoryRoom();
  const gameStorage = emptyGameStorage();
  const moderator = moderatorOf(room.host(), gameStorage);
  moderator.act({ type: "chooseGame", ...islandPair() });
  const playerStorage = emptyPlayerStorage();
  const anna = playerOf(room.join(), "Anna", playerStorage);
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id);
  await everythingDelivered();
  return { room, gameStorage, moderator, playerStorage, anna };
}

/** Every Role of the island, each with its text. */
function rolesSeenBy(player: PlayerSession) {
  const roles = get(player.view)?.roleSet?.roles;
  return roles?.filter((role) => role.name && role.ability).length;
}

test("a raised hand, a step of the Pointer or a death sends no Player the texts of the Roles again", async () => {
  const room = inMemoryRoom();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), undefined, clock);
  const link = await room.join().connect();
  const received: string[] = [];
  link.onMessage((text) => received.push(text));
  link.send(helloOf("Anna"));
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id);
  const [anna] = get(moderator.game).seats.map((seat) => seat.id);

  moderator.act({ type: "chooseGame", ...islandPair() });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "nextPhase" });
  moderator.act({ type: "nominate", nominator: anna, nominee: anna });
  moderator.act({ type: "startVote", pace: 1000 });
  const action = { type: "raiseHand", raised: true, attempt: 1 };
  link.send(JSON.stringify({ type: "act", number: 1, action }));
  await everythingDelivered();
  clock.advance(4000);
  moderator.act({ type: "changeLife", seat: anna, life: "dead" });
  await everythingDelivered();

  const last = JSON.parse(received.at(-1)!) as unknown;
  expect(last).toMatchObject({ view: { seats: [{ alive: false }] } });
  expect(received.filter((text) => text.includes("Verwirrter Küfer"))).toHaveLength(1);
});

test("a Player who takes a Seat or reloads the page sees all Roles with their texts", async () => {
  const { room, playerStorage, anna } = await tableOfAnna();
  expect(rolesSeenBy(anna)).toBe(8);

  anna.close();
  const reloaded = playerOf(room.join(), "Anna", playerStorage);
  await everythingDelivered();

  expect(rolesSeenBy(reloaded)).toBe(8);
});

test("a Player who returns sees the Roles of the game as it is now", async () => {
  const { room, gameStorage, moderator, anna } = await tableOfAnna();

  moderator.close();
  await everythingDelivered();
  const returned = moderatorOf(room.host(), gameStorage);
  await everythingDelivered();
  expect(rolesSeenBy(anna)).toBe(8);

  returned.close();
  await everythingDelivered();
  const withNewGame = moderatorOf(room.host(), gameStorage);
  withNewGame.act({ type: "newGame" });
  await everythingDelivered();

  expect(get(anna.view)).toMatchObject({ gameNumber: 3 });
  expect(get(anna.view)?.roleSet).toBeUndefined();
});

test("after the Moderator chooses another game, no Player ever sees a Role without its text", async () => {
  const { moderator, anna } = await tableOfAnna();
  const [seat] = get(moderator.game).seats.map((other) => other.id);
  const seen: { role?: string; known?: string }[] = [];
  anna.view.subscribe((view) => {
    const role = view?.believedRole;
    const known = view?.roleSet?.roles.find((other) => other.id === role)?.id;
    seen.push({ role, known });
  });
  const { rulebook, roleSet } = islandPair();
  const roles = roleSet.roles.map((role) => ({ ...role, id: `other-${role.id}` }));

  moderator.act({ type: "changeIdentity", seat, field: "believedRole", value: "net-mender" });
  moderator.act({ type: "showRoles" });
  await everythingDelivered();
  moderator.act({ type: "chooseGame", rulebook, roleSet: { ...roleSet, roles } });
  moderator.act({ type: "changeIdentity", seat, field: "believedRole", value: "other-net-mender" });
  moderator.act({ type: "showRoles" });
  await everythingDelivered();

  expect(seen.filter(({ role, known }) => role !== known)).toEqual([]);
  expect(seen.at(-1)).toEqual({ role: "other-net-mender", known: "other-net-mender" });
});
