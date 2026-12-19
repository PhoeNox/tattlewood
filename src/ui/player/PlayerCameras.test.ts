// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import type { LinkState } from "../../media/mediaLink";
import type { OtherMedia } from "../../media/mesh";
import { emptyGame, type Game } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { currentLanguage } from "../currentLanguage.svelte";
import { besidesView } from "./playerScreen.fixtures";
import PlayerScreen from "./PlayerScreen.svelte";

beforeEach(() => currentLanguage.choose("en"));

test("a Player sees a frame for the Camera of each Seat and of the Moderator, outside the buttons", () => {
  const game: Game = {
    ...emptyGame,
    seats: [
      { id: "s1", playerName: "Anna" },
      { id: "s2", playerName: "Ben" },
    ],
  };

  render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView });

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

  render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView });

  expect(screen.getByRole("group", { name: "Kamera der Spielleitung" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Kamera von Anna" })).toBeInTheDocument();
});

function other(connection: LinkState, seat?: string): OtherMedia {
  return { presence: { id: `page of ${seat}`, seat }, connection };
}

test("a symbol marks whoever takes part without a connection, but no absent Player", () => {
  const names = ["Anna", "Ben", "Clara", "Dora"];
  const seats = names.map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  const game: Game = { ...emptyGame, seats };
  const others = [other("failed"), other("connecting", "s2"), other("connected", "s3")];

  render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView, others });

  const marked = screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByRole("img", { name: "Not connected" }) !== null)
    .map((frame) => frame.getAttribute("aria-label"));
  expect(marked).toEqual(["Camera of the Moderator", "Camera of Ben"]);
});
