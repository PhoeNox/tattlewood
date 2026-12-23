// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import { createRawSnippet, tick } from "svelte";
import { beforeEach, expect, test } from "vitest";
import { fakeMesh } from "../../media/fakeMesh.fixtures";
import type { LinkState, MediaStatus } from "../../media/mediaLink";
import type { OtherMedia } from "../../media/mesh";
import { currentLanguage } from "../currentLanguage.svelte";
import TableCircle from "./TableCircle.svelte";

beforeEach(() => currentLanguage.choose("en"));

const seat = createRawSnippet(() => ({ render: () => "<button type=\"button\">Seat</button>" }));
const centre = createRawSnippet(() => ({ render: () => "<p>Centre</p>" }));

const nobody = new Set<string>();

/** The circle as the first of these Players sees it, at the Seats s1, s2 and so on. */
function renderCircle(names: readonly string[], mesh = fakeMesh()) {
  const seats = names.map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  return render(TableCircle, { seats, seat, centre, ownSeat: "s1", mesh, away: nobody });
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

test("the frames are named in German as well", () => {
  currentLanguage.choose("de");

  renderCircle(["Anna"]);

  expect(screen.getByRole("group", { name: "Kamera der Spielleitung" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Kamera von Anna" })).toBeInTheDocument();
});

function other(connection: LinkState, seat?: string, picture?: MediaStream): OtherMedia {
  return { presence: { id: `page of ${seat}`, seat }, connection, picture };
}

function told(status: Partial<MediaStatus>): MediaStatus {
  return { microphoneOn: false, sendsPicture: false, speaking: false, camerasHidden: false, ...status };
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

test("a symbol marks whoever takes part without a connection, but no absent Player, and goes once the connection is back", async () => {
  const others = [other("failed"), other("connecting", "s2"), other("connected", "s3")];

  const marked = () => screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByRole("img", { name: "Not connected" }) !== null)
    .map((frame) => frame.getAttribute("aria-label"));

  const mesh = fakeMesh({}, others);
  renderCircle(["Anna", "Ben", "Clara", "Dora"], mesh);
  expect(marked()).toEqual(["Camera of the Moderator", "Camera of Ben"]);

  mesh.others.set([other("connected"), other("connected", "s2"), other("connected", "s3")]);
  await tick();
  expect(marked()).toEqual([]);
});

function framesWithMicrophoneOff() {
  return screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByRole("img", { name: "Microphone off" }) !== null)
    .map((frame) => frame.getAttribute("aria-label"));
}

test("a symbol marks whose microphone is off, but nobody of whom that is not known", async () => {
  const others = [
    { ...other("connected"), status: told({ microphoneOn: false }) },
    { ...other("connected", "s2"), status: told({ microphoneOn: true }) },
    { ...other("connected", "s3"), status: told({ microphoneOn: false }) },
    other("connected", "s4"),
  ];

  const mesh = fakeMesh({}, others);
  renderCircle(["Anna", "Ben", "Clara", "Dora", "Emil"], mesh);
  expect(framesWithMicrophoneOff()).toEqual(["Camera of the Moderator", "Camera of Anna", "Camera of Clara"]);

  mesh.changeOwn({ microphone: "on" });
  await tick();
  expect(framesWithMicrophoneOff()).toEqual(["Camera of the Moderator", "Camera of Clara"]);

  mesh.changeOwn({ takesPart: false, microphone: "off" });
  await tick();
  expect(framesWithMicrophoneOff()).toEqual(["Camera of the Moderator", "Camera of Clara"]);
});

test.each([
  { who: "a Player", ownSeat: "s1", byNight: [] },
  { who: "the Moderator", ownSeat: undefined, byNight: ["Camera of the Moderator", "Camera of Ben"] },
])("by night $who sees the symbol only where they may, and in the morning it is back", async ({ ownSeat, byNight }) => {
  const others = [{ ...other("connected", "s2"), status: told({ microphoneOn: false }) }];
  const mesh = fakeMesh({}, others);
  const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];
  render(TableCircle, { seats, seat, centre, ownSeat, mesh, away: nobody });
  const byDay = framesWithMicrophoneOff();
  expect(byDay).toContain("Camera of Ben");

  mesh.camerasHidden.set(true);
  await tick();
  expect(framesWithMicrophoneOff()).toEqual(byNight);

  mesh.camerasHidden.set(false);
  await tick();
  expect(framesWithMicrophoneOff()).toEqual(byDay);
});

test("only the own frame tells that nobody sees the Camera, as long as that is so", async () => {
  const others = [other("connected"), other("connected", "s2")];
  const mesh = fakeMesh({ camera: "on", unseen: true }, others);
  const marked = () => screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByText("Night: nobody sees you") !== null)
    .map((frame) => frame.getAttribute("aria-label"));

  renderCircle(["Anna", "Ben"], mesh);
  expect(marked()).toEqual(["Camera of Anna"]);

  mesh.changeOwn({ unseen: false });
  await tick();
  expect(marked()).toEqual([]);
});

test("the hint in the own frame is given in German as well, and explains more when asked", () => {
  currentLanguage.choose("de");
  const mesh = fakeMesh({ camera: "on", unseen: true });

  renderCircle(["Anna"], mesh);

  const hint = within(screen.getByRole("group", { name: "Kamera von Anna" }))
    .getByText("Nacht: Niemand sieht dich");
  expect(hint).toHaveAttribute("title", expect.stringContaining("bleibt an"));
});

test("the frame of whoever speaks is lit, the own one and that of the Moderator included", async () => {
  const others = [
    { ...other("connected"), status: told({ microphoneOn: true, speaking: true }) },
    { ...other("connected", "s2"), status: told({ microphoneOn: true, speaking: false }) },
    other("connected", "s3"),
  ];
  const mesh = fakeMesh({ microphone: "on", speaking: true }, others);
  const lit = () => screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByText("Speaking") !== null)
    .map((frame) => frame.getAttribute("aria-label"));

  renderCircle(["Anna", "Ben", "Clara"], mesh);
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

test("by night no frame at the table shows a picture, also none that a Private Talk shows", async () => {
  const [annas, bens] = ["a", "b"].map((id) => ({ id }) as MediaStream);
  const mesh = fakeMesh({ camera: "on", picture: annas }, [other("connected", "s2", bens)]);
  renderCircle(["Anna", "Ben"], mesh);
  const shown = () => screen.getAllByRole("group", { name: /^Camera of / })
    .flatMap((frame) => frame.querySelector("video")?.srcObject ?? []);
  expect(shown()).toEqual([annas, bens]);

  mesh.camerasHidden.set(true);
  await tick();
  expect(shown()).toEqual([]);

  mesh.camerasHidden.set(false);
  await tick();
  expect(shown()).toEqual([annas, bens]);
});
