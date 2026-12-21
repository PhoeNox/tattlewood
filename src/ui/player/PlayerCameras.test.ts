// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import type { LinkState, MediaStatus } from "../../media/mediaLink";
import type { OtherMedia, OwnMedia } from "../../media/mesh";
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

function other(connection: LinkState, seat?: string, picture?: MediaStream): OtherMedia {
  return { presence: { id: `page of ${seat}`, seat }, connection, picture };
}

function told(status: Partial<MediaStatus>): MediaStatus {
  return { microphoneOn: false, cameraOn: false, speaking: false, camerasHidden: false, ...status };
}

test("each picture stands in the frame of its person, and only the own one is mirrored", () => {
  const names = ["Anna", "Ben", "Clara"];
  const seats = names.map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  const game: Game = { ...emptyGame, seats };
  const [annas, bens, moderators] = ["a", "b", "m"].map((id) => ({ id }) as MediaStream);
  const others = [other("connected", "s2", bens), other("connected", undefined, moderators)];
  const own: OwnMedia = { takesPart: true, replaced: false, speaking: false, microphone: "off", camera: "on", picture: annas };

  render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView, own, others });

  const shown = screen.getAllByRole("group", { name: /^Camera of / }).map((frame) => {
    const video = frame.querySelector("video");
    return [frame.getAttribute("aria-label"), video?.srcObject, video?.matches(".mirrored")];
  });
  expect(shown).toEqual([
    ["Camera of the Moderator", moderators, false],
    ["Camera of Anna", annas, true],
    ["Camera of Ben", bens, false],
    ["Camera of Clara", undefined, undefined],
  ]);
});

test("a picture is not loaded again when something else at the table changes", async () => {
  const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];
  const view = viewFor({ ...emptyGame, seats }, "s1");
  const [annas, bens, laterOnes] = ["a", "b", "c"].map((id) => ({ id }) as MediaStream);
  const own: OwnMedia = { takesPart: true, replaced: false, speaking: false, microphone: "off", camera: "on", picture: annas };
  const others = [other("connected", "s2", bens), other("connecting")];
  const { rerender } = render(PlayerScreen, { view, ...besidesView, own, others });
  const [annasVideo, bensVideo] = ["Anna", "Ben"].map((name) =>
    screen.getByRole("group", { name: `Camera of ${name}` }).querySelector("video")!);
  const loaded: unknown[] = [];
  for (const video of [annasVideo, bensVideo]) {
    const { srcObject } = video;
    Object.defineProperty(video, "srcObject", {
      get: () => srcObject, set: (picture) => loaded.push(picture),
    });
  }

  const hands = { nominatorName: "Anna", nomineeName: "Ben", state: "voting", hands: ["s2"], votes: 1 } as const;
  await rerender({ view: { ...view, nomination: hands }, own: { ...own } });
  await rerender({ others: [other("connected", "s2", bens), other("connected")] });
  expect(loaded).toEqual([]);

  await rerender({ others: [other("connected", "s2", laterOnes)] });
  expect(loaded).toEqual([laterOnes]);
});

test("a symbol marks whoever takes part without a connection, but no absent Player, and goes once the connection is back", async () => {
  const names = ["Anna", "Ben", "Clara", "Dora"];
  const seats = names.map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  const game: Game = { ...emptyGame, seats };
  const others = [other("failed"), other("connecting", "s2"), other("connected", "s3")];

  const marked = () => screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByRole("img", { name: "Not connected" }) !== null)
    .map((frame) => frame.getAttribute("aria-label"));

  const { rerender } = render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView, others });
  expect(marked()).toEqual(["Camera of the Moderator", "Camera of Ben"]);

  await rerender({ others: [other("connected"), other("connected", "s2"), other("connected", "s3")] });
  expect(marked()).toEqual([]);
});

test("a symbol marks whose microphone is off, but nobody of whom that is not known", async () => {
  const names = ["Anna", "Ben", "Clara", "Dora", "Emil"];
  const seats = names.map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  const game: Game = { ...emptyGame, seats };
  const others = [
    { ...other("connected"), status: told({ microphoneOn: false }) },
    { ...other("connected", "s2"), status: told({ microphoneOn: true }) },
    { ...other("connected", "s3"), status: told({ microphoneOn: false }) },
    other("connected", "s4"),
  ];
  const view = viewFor(game, "s1");
  const marked = () => screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByRole("img", { name: "Microphone off" }) !== null)
    .map((frame) => frame.getAttribute("aria-label"));

  const { rerender } = render(PlayerScreen, { view, ...besidesView, others });
  expect(marked()).toEqual(["Camera of the Moderator", "Camera of Anna", "Camera of Clara"]);

  const own: OwnMedia = { takesPart: true, replaced: false, speaking: false, microphone: "on", camera: "off" };
  await rerender({ own });
  expect(marked()).toEqual(["Camera of the Moderator", "Camera of Clara"]);

  await rerender({ own: { ...own, takesPart: false, replaced: false, microphone: "off" } });
  expect(marked()).toEqual(["Camera of the Moderator", "Camera of Clara"]);
});

test.each([
  { camera: "on", camerasHidden: true, isTold: true },
  { camera: "on", camerasHidden: false, isTold: false },
  { camera: "off", camerasHidden: true, isTold: false },
] as const)("with the Camera $camera and the Cameras hidden $camerasHidden, the own frame tells that nobody sees it: $isTold", ({ camera, camerasHidden, isTold }) => {
  const game: Game = { ...emptyGame, seats: [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }] };
  const own: OwnMedia = { takesPart: true, replaced: false, speaking: false, microphone: "off", camera };

  render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView, own, camerasHidden });

  const told = (name: string) =>
    within(screen.getByRole("group", { name })).queryByText("Night: nobody sees you") !== null;
  expect([told("Camera of Anna"), told("Camera of Ben"), told("Camera of the Moderator")])
    .toEqual([isTold, false, false]);
});

test("the hint in the own frame is given in German as well, and explains more when asked", () => {
  currentLanguage.choose("de");
  const game: Game = { ...emptyGame, seats: [{ id: "s1", playerName: "Anna" }] };
  const own: OwnMedia = { takesPart: true, replaced: false, speaking: false, microphone: "off", camera: "on" };

  render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView, own, camerasHidden: true });

  const hint = within(screen.getByRole("group", { name: "Kamera von Anna" }))
    .getByText("Nacht: Niemand sieht dich");
  expect(hint).toHaveAttribute("title", expect.stringContaining("bleibt an"));
});

test("the frame of whoever speaks is lit, the own one and that of the Moderator included", async () => {
  const names = ["Anna", "Ben", "Clara"];
  const seats = names.map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  const view = viewFor({ ...emptyGame, seats }, "s1");
  const others = [
    { ...other("connected"), status: told({ microphoneOn: true, speaking: true }) },
    { ...other("connected", "s2"), status: told({ microphoneOn: true, speaking: false }) },
    other("connected", "s3"),
  ];
  const own: OwnMedia = { takesPart: true, replaced: false, speaking: true, microphone: "on", camera: "off" };
  const lit = () => screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByText("Speaking") !== null)
    .map((frame) => frame.getAttribute("aria-label"));

  const { rerender } = render(PlayerScreen, { view, ...besidesView, own, others });
  expect(lit()).toEqual(["Camera of the Moderator", "Camera of Anna"]);

  await rerender({ own: { ...own, speaking: false } });
  expect(lit()).toEqual(["Camera of the Moderator"]);

  currentLanguage.choose("de");
  await rerender({ own });
  expect(within(screen.getByRole("group", { name: "Kamera von Anna" })).getByText("Spricht"))
    .toBeInTheDocument();
});
