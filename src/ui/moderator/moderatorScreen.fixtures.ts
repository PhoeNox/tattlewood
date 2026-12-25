// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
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

export function discOf(playerName: string): HTMLElement {
  const name = new RegExp(`^Role of ${playerName}`);
  return screen.getByRole("button", { name });
}

/** At the disc of the Seat, in the dialog that it opens and that the choice closes. */
export async function chooseRole(
  playerName: string, kind: "True Role" | "Believed Role", role: string,
): Promise<void> {
  const user = userEvent.setup();
  await user.click(discOf(playerName));
  const dialog = within(screen.getByRole("dialog"));
  await user.click(dialog.getByRole("button", { name: kind }));
  await user.click(dialog.getByRole("button", { name: role }));
}

/** A running game in its first day. */
export function byDay(seats: Game["seats"] = []): Game {
  const actions: ModeratorAction[] = [
    { type: "chooseGame", ...islandPair() },
    { type: "showRoles" },
    { type: "nextPhase" },
  ];
  return applying({ ...emptyGame, seats }, actions);
}

/** By day, with Ben nominated and no vote started. */
export function nominated(): Game {
  const seats = ["Anna", "Ben", "Clara"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  const day = byDay(seats);
  return applying(day, [{ type: "nominate", nominator: "s1", nominee: "s2" }]);
}

function applying(start: Game, actions: readonly ModeratorAction[]): Game {
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random),
    start,
  );
}
