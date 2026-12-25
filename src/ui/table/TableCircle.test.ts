// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import { createRawSnippet, tick } from "svelte";
import { beforeEach, expect, test } from "vitest";
import { fakeMesh } from "../../media/fakeMesh.fixtures";
import type { LinkState } from "../../media/mediaLink";
import type { OtherMedia } from "../../media/mesh";
import { contextOfChats } from "../chat/pageChats.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import type { SeatPlace } from "./circleLayout";
import TableCircle from "./TableCircle.svelte";

beforeEach(() => currentLanguage.choose("en"));

const seat = createRawSnippet(() => ({ render: () => "<button type=\"button\">Seat</button>" }));
const centre = createRawSnippet(() => ({ render: () => "<p>Centre</p>" }));

const nobody = new Set<string>();

/** The circle as the first of these Players sees it, at the Seats s1, s2 and so on. */
function renderCircle(names: readonly string[], mesh = fakeMesh()) {
  const seats = names.map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  const props = { seats, seat, centre, ownSeat: "s1", mesh, away: nobody };
  return render(TableCircle, { props, context: contextOfChats() });
}

test("there is a frame for the Camera of each Seat and of the Moderator, outside the buttons", () => {
  renderCircle(["Anna", "Ben"]);

  const frames = screen.getAllByRole("group", { name: /^Camera of / });
  expect(frames.map((frame) => frame.getAttribute("aria-label"))).toEqual([
    "Camera of the Moderator",
    "Camera of Anna",
    "Camera of Ben",
  ]);
  frames.forEach((frame) => expect(frame.closest("button")).toBeNull());
});

test("what the symbols in a picture mean is told where the Seat lies over it", () => {
  const seatWithTitle = createRawSnippet((_seat: () => object, _place: () => object, title: () => string | undefined) =>
    ({ render: () => `<button type="button">${title()}</button>` }));
  const props = {
    seats: [{ id: "s1", playerName: "Anna" }],
    seat: seatWithTitle, centre, ownSeat: "s1", away: nobody,
    mesh: fakeMesh(),
  };

  render(TableCircle, { props, context: contextOfChats() });

  expect(screen.getByRole("button").textContent).toBe("Microphone off");
});

test("the line for notes only makes room for a symbol in the pictures that show one", () => {
  const seatWithNotes = createRawSnippet((_seat: () => object, place: () => SeatPlace) =>
    ({ render: () => `<p>${place().noteLine === place().noteLineBesideSymbol}</p>` }));
  const seats = ["s1", "s2"].map((id) => ({ id, playerName: id }));
  const props = {
    seats, seat: seatWithNotes, centre, ownSeat: "s1", away: new Set(["s2"]), mesh: fakeMesh(),
  };

  render(TableCircle, { props, context: contextOfChats() });

  const circle = screen.getByRole("list", { name: "Seats" });
  const makesRoom = within(circle).getAllByRole("listitem")
    .map((item) => within(item).getByRole("paragraph").textContent);
  expect(makesRoom).toEqual(["false", "true"]);
});

test("each Seat tells whether its Player speaks or is muted", () => {
  const status = { microphoneOn: true, sendsPicture: false, speaking: true, camerasHidden: false };
  const speaking = { ...other("connected", "s2"), status };
  const muted = {
    ...other("connected", "s3"), status: { ...status, microphoneOn: false, speaking: false },
  };

  renderCircle(["Anna", "Ben", "Clara"], fakeMesh({ microphone: "on" }, [speaking, muted]));

  const circle = screen.getByRole("list", { name: "Seats" });
  const told = within(circle).getAllByRole("listitem")
    .map((seat) => within(seat).getByRole("group").textContent?.trim());
  expect(told).toEqual(["", "Speaking", "Microphone off"]);
});

test("the frames are named in German as well", () => {
  currentLanguage.choose("de");

  renderCircle(["Anna"]);

  expect(screen.getByRole("group", { name: "Kamera der Spielleitung" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Kamera von Anna" })).toBeInTheDocument();
});

function other(connection: LinkState, seat?: string, picture?: MediaStream): OtherMedia {
  return { presence: { id: `page of ${seat}`, seat }, connection, picture };
}

test("each picture stands in the frame of its person, and only the own one is mirrored", () => {
  const [annas, bens, moderators] = ["a", "b", "m"].map((id) => ({ id }) as MediaStream);
  const others = [other("connected", "s2", bens), other("connected", undefined, moderators)];
  const mesh = fakeMesh({ camera: "on", picture: annas }, others);

  renderCircle(["Anna", "Ben", "Clara"], mesh);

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
  const [annas, bens, laterOnes] = ["a", "b", "c"].map((id) => ({ id }) as MediaStream);
  const others = [other("connected", "s2", bens), other("connecting")];
  const mesh = fakeMesh({ camera: "on", picture: annas }, others);
  const { rerender } = renderCircle(["Anna", "Ben"], mesh);
  const [annasVideo, bensVideo] = ["Anna", "Ben"].map((name) =>
    screen.getByRole("group", { name: `Camera of ${name}` }).querySelector("video")!);
  const loaded: unknown[] = [];
  for (const video of [annasVideo, bensVideo]) {
    const { srcObject } = video;
    Object.defineProperty(video, "srcObject", {
      get: () => srcObject, set: (picture) => loaded.push(picture),
    });
  }

  mesh.changeOwn({ speaking: true });
  await rerender({ pointer: "s2" });
  mesh.others.set([other("connected", "s2", bens), other("connected")]);
  await tick();
  expect(loaded).toEqual([]);

  mesh.others.set([other("connected", "s2", laterOnes)]);
  await tick();
  expect(loaded).toEqual([laterOnes]);
});
