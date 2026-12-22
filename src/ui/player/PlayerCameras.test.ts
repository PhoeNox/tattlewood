// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import { tick } from "svelte";
import { beforeEach, expect, test } from "vitest";
import { fakeMesh } from "../../media/fakeMesh.fixtures";
import type { LinkState, MediaStatus } from "../../media/mediaLink";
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
  const mesh = fakeMesh({ camera: "on", picture: annas }, others);

  render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView, mesh });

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
  const others = [other("connected", "s2", bens), other("connecting")];
  const mesh = fakeMesh({ camera: "on", picture: annas }, others);
  const { rerender } = render(PlayerScreen, { view, ...besidesView, mesh });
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
  mesh.changeOwn({ speaking: true });
  await rerender({ view: { ...view, nomination: hands } });
  mesh.others.set([other("connected", "s2", bens), other("connected")]);
  await tick();
  expect(loaded).toEqual([]);

  mesh.others.set([other("connected", "s2", laterOnes)]);
  await tick();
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

  const mesh = fakeMesh({}, others);
  render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView, mesh });
  expect(marked()).toEqual(["Camera of the Moderator", "Camera of Ben"]);

  mesh.others.set([other("connected"), other("connected", "s2"), other("connected", "s3")]);
  await tick();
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

  const mesh = fakeMesh({}, others);
  render(PlayerScreen, { view, ...besidesView, mesh });
  expect(marked()).toEqual(["Camera of the Moderator", "Camera of Anna", "Camera of Clara"]);

  mesh.changeOwn({ microphone: "on" });
  await tick();
  expect(marked()).toEqual(["Camera of the Moderator", "Camera of Clara"]);

  mesh.changeOwn({ takesPart: false, microphone: "off" });
  await tick();
  expect(marked()).toEqual(["Camera of the Moderator", "Camera of Clara"]);
});

test("only the own frame tells that nobody sees the Camera, as long as that is so", async () => {
  const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];
  const view = viewFor({ ...emptyGame, seats }, "s1");
  const mesh = fakeMesh({ camera: "on", unseen: true }, [other("connected"), other("connected", "s2")]);
  const told = () => screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByText("Night: nobody sees you") !== null)
    .map((frame) => frame.getAttribute("aria-label"));

  render(PlayerScreen, { view, ...besidesView, mesh });
  expect(told()).toEqual(["Camera of Anna"]);

  mesh.changeOwn({ unseen: false });
  await tick();
  expect(told()).toEqual([]);
});

test("the hint in the own frame is given in German as well, and explains more when asked", () => {
  currentLanguage.choose("de");
  const game: Game = { ...emptyGame, seats: [{ id: "s1", playerName: "Anna" }] };
  const mesh = fakeMesh({ camera: "on", unseen: true });

  render(PlayerScreen, { view: viewFor(game, "s1"), ...besidesView, mesh });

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
  const mesh = fakeMesh({ microphone: "on", speaking: true }, others);
  const lit = () => screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByText("Speaking") !== null)
    .map((frame) => frame.getAttribute("aria-label"));

  render(PlayerScreen, { view, ...besidesView, mesh });
  expect(lit()).toEqual(["Camera of the Moderator", "Camera of Anna"]);

  mesh.changeOwn({ speaking: false });
  await tick();
  expect(lit()).toEqual(["Camera of the Moderator"]);

  currentLanguage.choose("de");
  mesh.changeOwn({ speaking: true });
  await tick();
  expect(within(screen.getByRole("group", { name: "Kamera von Anna" })).getByText("Spricht"))
    .toBeInTheDocument();
});
