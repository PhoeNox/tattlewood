// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { inMemoryMedia } from "../../media/inMemoryMedia.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame } from "../../table/game";
import { applyModeratorAction } from "../../table/moderatorAction";
import { currentLanguage } from "../currentLanguage.svelte";
import { openTableMenu } from "../table/drawers.fixtures";
import { renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function nightStorage() {
  const chosen = applyModeratorAction(
    emptyGame, { type: "chooseGame", ...islandPair() }, Math.random,
  );
  const seats = [{ id: "s1", playerName: "Anna", trueRole: "tide-reader", team: "islanders" }];
  const shown = applyModeratorAction({ ...chosen, seats }, { type: "showRoles" }, Math.random);
  const storage = emptyGameStorage();
  storage.keepGame(shown);
  return storage;
}

async function nightWithCameraOn() {
  const user = userEvent.setup();
  const media = inMemoryMedia();
  renderModerator(inMemoryRoom().host(), nightStorage(), media);
  await user.click(screen.getByRole("button", { name: "Turn Camera on" }));
  await screen.findByRole("button", { name: "Turn Camera off" });
  return { user, media };
}

test("by night the Moderator's own Camera stays on but shows no picture, and the Moderator is told so", async () => {
  const { media } = await nightWithCameraOn();

  const frame = screen.getByRole("group", { name: "Camera of the Moderator" });
  expect(frame.querySelector("video")).toBeNull();
  expect(within(frame).getByText("Night: nobody sees you")).toBeVisible();
  expect(media.cameras.map(({ isReleased }) => isReleased)).toEqual([false]);
});

test("once a winner is entered at night the picture returns, but the light of the night stays", async () => {
  const { user, media } = await nightWithCameraOn();

  await openTableMenu();
  const gameEnd = within(screen.getByRole("region", { name: "End of the game" }));
  await user.selectOptions(gameEnd.getByLabelText("Winning Team"), "Islanders");

  const frame = screen.getByRole("group", { name: "Camera of the Moderator" });
  await vi.waitFor(() =>
    expect(frame.querySelector("video")?.srcObject).toBe(media.cameras[0].picture));
  expect(within(frame).queryByText("Night: nobody sees you")).toBeNull();
  expect(document.body.dataset.phase).toBe("night");
});
