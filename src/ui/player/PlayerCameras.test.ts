// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import { emptyGame, type Game } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { noNotes } from "../../table/privateNotes";
import { currentLanguage } from "../currentLanguage.svelte";
import PlayerScreen from "./PlayerScreen.svelte";

beforeEach(() => currentLanguage.choose("en"));

const withoutNotes = { moderatorAway: false, notes: noNotes, onnote: () => {}, onact: () => {} };

test("a Player sees a frame for the Camera of each Seat and of the Moderator, outside the buttons", () => {
  const game: Game = {
    ...emptyGame,
    seats: [
      { id: "s1", playerName: "Anna" },
      { id: "s2", playerName: "Ben" },
    ],
  };

  render(PlayerScreen, { view: viewFor(game, "s1"), ...withoutNotes });

  const frames = screen.getAllByRole("group", { name: /^Camera of / });
  expect(frames.map((frame) => frame.getAttribute("aria-label"))).toEqual([
    "Camera of the Moderator",
    "Camera of Anna",
    "Camera of Ben",
  ]);
  frames.forEach((frame) => expect(frame.closest("button")).toBeNull());
});

test("the frames are named in German as well", () => {
  currentLanguage.choose("de");
  const game: Game = { ...emptyGame, seats: [{ id: "s1", playerName: "Anna" }] };

  render(PlayerScreen, { view: viewFor(game, "s1"), ...withoutNotes });

  expect(screen.getByRole("group", { name: "Kamera der Spielleitung" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Kamera von Anna" })).toBeInTheDocument();
});
