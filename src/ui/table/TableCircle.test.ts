// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import { createRawSnippet, tick } from "svelte";
import { beforeEach, expect, test } from "vitest";
import { fakeMesh } from "../../media/fakeMesh.fixtures";
import type { LinkState } from "../../media/mediaLink";
import type { OtherMedia } from "../../media/mesh";
import type { PublicNomination } from "../../table/nominationView";
import { theModerator } from "../../table/person";
import { contextOfChats } from "../chat/pageChats.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { noClicks, plainSeat } from "./shownSeat.fixtures";
import TableCircle from "./TableCircle.svelte";

beforeEach(() => currentLanguage.choose("en"));

const centre = createRawSnippet(() => ({ render: () => "<p>Centre</p>" }));

const openAtSeats = { menu: undefined, toggleMenu: () => {}, closeMenu: () => {} };
const nobody = new Set<string>();

/** The circle as the first of these Players sees it, at the Seats s1, s2 and so on. */
function renderCircle(names: readonly string[], mesh = fakeMesh()) {
  const seats = names.map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  const props = {
    seats, shownSeat: plainSeat, clicks: noClicks, centre, ownSeat: "s1", mesh, away: nobody,
    wishes: [],
  };
  return render(TableCircle, { props, context: contextOfChats() });
}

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

test("raised hands are told with their places in the order, drawn from two on", async () => {
  const { container, rerender } = renderCircle(["Anna", "Ben"]);
  const drawn = () => [...container.querySelectorAll(".hand")]
    .map((hand) => hand.textContent.trim());

  await rerender({ wishes: ["s2"], openAtSeats });
  expect(screen.getByRole("button", { name: "Ben Hand raised to speak, number 1" })).toBeVisible();
  expect(drawn()).toEqual([""]);

  await rerender({ wishes: ["s2", theModerator, "s1"], ownSeat: undefined });
  expect(screen.getByRole("button", { name: "Anna Hand raised to speak, number 3" })).toBeVisible();
  expect(screen.getByText("Hand raised to speak, number 2")).toBeInTheDocument();
  expect(drawn()).toEqual(["1", "2", "3"]);

  await rerender({ ownSeat: "s1" });
  const moderator = { name: "Moderator Hand raised to speak, number 2" };
  expect(screen.getByRole("button", moderator)).toBeVisible();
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

function votingInTurnAt(seat: string): PublicNomination {
  return {
    nominator: "s1", nominee: "s2", nominatorName: "Anna", nomineeName: "Ben", state: "voting",
    attempt: 1, hands: [], votes: 0, pointer: { at: seat },
  };
}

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
  const nomination = votingInTurnAt("s2");
  await rerender({ nomination });
  mesh.others.set([other("connected", "s2", bens), other("connected")]);
  await tick();
  expect(loaded).toEqual([]);

  mesh.others.set([other("connected", "s2", laterOnes)]);
  await tick();
  expect(loaded).toEqual([laterOnes]);
});
