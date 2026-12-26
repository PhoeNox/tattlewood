// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { islandPair } from "../content/testing/islandContent";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import type { PlayerSession } from "./playerSession";
import { emptyGameStorage, moderatorOf, playerOf } from "./sessions.fixtures";

async function tableOfAnna() {
  const room = inMemoryRoom();
  const gameStorage = emptyGameStorage();
  const moderator = moderatorOf(room.host(), gameStorage);
  moderator.act({ type: "chooseGame", ...islandPair() });
  const anna = playerOf(room.join(), "Anna");
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id);
  await everythingDelivered();
  return { room, gameStorage, moderator, anna };
}

/** Every Role of the island, each with its text. */
function rolesSeenBy(player: PlayerSession) {
  const roles = get(player.view)?.roleSet?.roles;
  return roles?.filter((role) => role.name && role.ability).length;
}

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
