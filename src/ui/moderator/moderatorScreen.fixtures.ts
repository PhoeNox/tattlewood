// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, render, screen, within } from "@testing-library/svelte";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { onTestFinished, vi } from "vitest";
import type { HostedRoom } from "../../connection/room";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage, moderatorName, sharedMedia } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { discOf } from "../table/disc.fixtures";
import { openSeatMenu } from "../table/seatMenu.fixtures";
import ModeratorScreen from "./ModeratorScreen.svelte";

export function renderModerator(
  room: HostedRoom, storage = emptyGameStorage(), network = sharedMedia,
) {
  const media = network.adaptersOf(moderatorName);
  return render(ModeratorScreen, { room, storage, media, onleave: () => {} });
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

/** What the Moderator is offered next in the middle of the table. */
export function nextSteps(): (string | undefined)[] {
  const middle = within(screen.getByRole("main").querySelector<HTMLElement>(".middle")!);
  return middle.queryAllByRole("button").map((button) => button.textContent?.trim());
}

/**
 * Clicks it in the middle of the table, once the pause is over in which a step that is offered anew
 * takes no click. Without userEvent, so that it also works while the timers stand still.
 */
export async function takeStep(name: string): Promise<void> {
  const afterPause = Date.now() + 1000;
  vi.setSystemTime(afterPause);
  onTestFinished(() => void vi.useRealTimers());
  const middle = within(screen.getByRole("main"));
  await fireEvent.click(middle.getByRole("button", { name }));
}

/** In the menu of the one who nominates; the nominee is picked next. */
export async function beginNomination(user: UserEvent, nominator: string): Promise<void> {
  const menu = await openSeatMenu(user, nominator);
  await user.click(menu.getByRole("button", { name: /^Nominates …/ }));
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

/** A game whose Roles are dealt and not yet shown. */
export function dealt(seats: Game["seats"]): Game {
  const roles = ["tide-reader", "false-pilot"];
  const actions: ModeratorAction[] = [
    { type: "chooseGame", ...islandPair() },
    { type: "dealRoles", roles },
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
