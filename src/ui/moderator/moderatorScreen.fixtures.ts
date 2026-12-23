// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render } from "@testing-library/svelte";
import type { HostedRoom } from "../../connection/room";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage, moderatorName, sharedMedia } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import ModeratorScreen from "./ModeratorScreen.svelte";

export function renderModerator(
  room: HostedRoom, storage = emptyGameStorage(), network = sharedMedia,
) {
  const media = network.adaptersOf(moderatorName);
  return render(ModeratorScreen, { room, storage, media, onleave: () => {} });
}

/** By day, with Ben nominated and no vote started. */
export function nominated(): Game {
  const seats = ["Anna", "Ben", "Clara"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  const actions: ModeratorAction[] = [
    { type: "chooseGame", ...islandPair() },
    { type: "showRoles" },
    { type: "nextPhase" },
    { type: "nominate", nominator: "s1", nominee: "s2" },
  ];
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random),
    { ...emptyGame, seats } as Game,
  );
}
