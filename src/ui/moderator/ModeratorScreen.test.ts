// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { afterEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { inMemoryMedia } from "../../media/inMemoryMedia.fixtures";
import { SPEECH_HOLD_MS } from "../../media/speechHold";
import {
  emptyGameStorage, emptyPlayerStorage, fakeClock, playerOf,
} from "../../session/sessions.fixtures";
import { openSeatDetails, pictureOf, shownMenu } from "../table/seatMenu.fixtures";
import { renderModerator } from "./moderatorScreen.fixtures";

afterEach(() => vi.useRealTimers());

const start = Date.UTC(2026, 0, 1);

function waitingNames(): (string | null)[] {
  const waiting = screen.getByRole("region", { name: "Waiting for a Seat" });
  return within(waiting).queryAllByRole("listitem").map(firstText);
}

function firstText(element: HTMLElement): string | null {
  return within(element).getAllByText(/./)[0].textContent;
}

/** The picture of each Seat, the first of its buttons. */
function seats(): HTMLElement[] {
  const circle = screen.getByRole("list", { name: "Seats" });
  return [...circle.children].map((seat) => within(seat as HTMLElement).getAllByRole("button")[0]);
}

function seatNames(): (string | null)[] {
  return seats().map(firstText);
}

test("the Moderator copies the Invitation and sees who waits", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const hosted = room.host();
  renderModerator(hosted);
  expect(screen.getByText("Nobody is waiting.")).toBeVisible();
  expect(screen.getByLabelText("Invitation")).toHaveValue(hosted.invitation);

  await user.click(screen.getByRole("button", { name: "Copy Invitation" }));

  expect(await screen.findByText("Copied")).toBeVisible();
  await expect(navigator.clipboard.readText()).resolves.toBe(hosted.invitation);

  playerOf(room.join(), "Anna");
  const ben = playerOf(room.join(), "Ben");
  await screen.findByText("Ben");
  expect(waitingNames()).toEqual(["Anna", "Ben"]);
  const waiting = screen.getByRole("region", { name: "Waiting for a Seat" });
  expect(within(waiting).getByText("2")).toBeVisible();

  ben.close();
  await vi.waitFor(() => expect(waitingNames()).toEqual(["Anna"]));
});

test("without access to the clipboard the Invitation is selected for copying by hand", async () => {
  const user = userEvent.setup();
  renderModerator(inMemoryRoom().host());
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
  const field = screen.getByLabelText<HTMLInputElement>("Invitation");

  await user.click(screen.getByRole("button", { name: "Copy Invitation" }));

  expect(await screen.findByText(/copy it by hand/)).toBeVisible();
  expect(field.selectionEnd! - field.selectionStart!).toBe(field.value.length);
});

test("the Moderator seats waiting Players, reorders and deletes Seats", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  expect(screen.getByText("Nobody is seated yet")).toBeVisible();
  const anna = playerOf(room.join(), "Anna");
  playerOf(room.join(), "Ben");
  playerOf(room.join(), "Clara");

  for (const name of ["Anna", "Ben", "Clara"]) {
    await user.click(await screen.findByRole("button", { name: `Give ${name} a Seat` }));
  }
  expect(waitingNames()).toEqual([]);
  expect(seatNames()).toEqual(["Anna", "Ben", "Clara"]);

  await openSeatDetails(user, "Anna");
  expect(screen.getByRole("heading", { level: 2, name: "Anna" })).toBeVisible();
  vi.setSystemTime(start);
  await user.click(screen.getByRole("button", { name: "Move clockwise" }));
  await user.click(screen.getByRole("button", { name: "Move clockwise" }));
  expect(seatNames()).toEqual(["Ben", "Anna", "Clara"]);
  vi.setSystemTime(start + 1000);
  await user.click(screen.getByRole("button", { name: "Move clockwise" }));
  expect(seatNames()).toEqual(["Ben", "Clara", "Anna"]);
  await user.click(screen.getByRole("button", { name: "Move counterclockwise" }));
  expect(seatNames()).toEqual(["Ben", "Anna", "Clara"]);
  await openSeatDetails(user, "Ben");
  await user.click(screen.getByRole("button", { name: "Move counterclockwise" }));
  expect(seatNames()).toEqual(["Clara", "Anna", "Ben"]);
  await openSeatDetails(user, "Anna");
  await vi.waitFor(() => {
    expect(get(anna.view)?.seats.map((seat) => seat.playerName)).toEqual(["Clara", "Anna", "Ben"]);
  });

  await user.click(screen.getByRole("button", { name: "Delete Seat" }));

  expect(seatNames()).toEqual(["Clara", "Ben"]);
  await vi.waitFor(() => expect(get(anna.state)).toBe("seatDeleted"));
});

test("a Seat whose Player is not connected is marked", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const anna = playerOf(room.join(), "Anna");
  playerOf(room.join(), "Ben");
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));
  await user.click(await screen.findByRole("button", { name: "Give Ben a Seat" }));
  expect(seatNames()).toEqual(["Anna", "Ben"]);

  anna.close();

  await vi.waitFor(() => expect(within(seats()[0]).getByText("offline")).toBeVisible());
  expect(within(seats()[1]).queryByText("offline")).toBeNull();
});

test("the Moderator hands the Seat of an absent Player over to a waiting one", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const anna = playerOf(room.join(), "Anna");
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));
  await openSeatDetails(user, "Anna");
  expect(screen.queryByRole("region", { name: "Hand the Seat over" })).toBeNull();

  anna.close();
  playerOf(room.join(), "Dora");
  await user.click(await screen.findByRole("button", { name: "Hand the Seat over to Dora" }));

  expect(seatNames()).toEqual(["Dora"]);
  expect(shownMenu("Dora")).toBeUndefined();
  await vi.waitFor(() => expect(pictureOf("Dora")).toHaveFocus());
  expect(waitingNames()).toEqual([]);
  await vi.waitFor(() => expect(within(seats()[0]).queryByText("offline")).toBeNull());
});

test("the Moderator chooses a game and returns to the table", async () => {
  const user = userEvent.setup();
  renderModerator(inMemoryRoom().host());

  await user.click(screen.getByRole("button", { name: "Choose a game" }));

  expect(screen.getByRole("heading", { name: "Choose a game" })).toBeVisible();
  expect(screen.getByText("Nobody is seated yet")).not.toBeVisible();

  await user.click(screen.getByRole("button", { name: "Back to the table" }));

  expect(screen.getByText("Nobody is seated yet")).toBeVisible();
  const choice = screen.getByRole("heading", { name: "Choose a game", hidden: true });
  expect(choice).not.toBeVisible();
});

test("the Moderator is told of whoever arrives while choosing the first game, and can seat them", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  await user.click(screen.getByRole("button", { name: "Choose a game" }));

  playerOf(room.join(), "Anna");

  expect(await screen.findByText("Anna is waiting for a Seat")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Give Anna a Seat" }));
  expect(screen.queryByText("Anna is waiting for a Seat")).toBeNull();
});

test("every Seat has a frame for its Camera, outside its button, and the Moderator has one too", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  playerOf(room.join(), "Anna");
  playerOf(room.join(), "Ben");
  for (const name of ["Anna", "Ben"]) {
    await user.click(await screen.findByRole("button", { name: `Give ${name} a Seat` }));
  }

  const frames = await screen.findAllByRole("group", { name: /^Camera of / });

  expect(frames.map((frame) => frame.getAttribute("aria-label"))).toEqual([
    "Camera of the Moderator",
    "Camera of Anna",
    "Camera of Ben",
  ]);
  frames.forEach((frame) => expect(frame.closest("button")).toBeNull());
});

test("the Moderator sees at the frame of a Player that the direct connection broke", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  renderModerator(room.host(), emptyGameStorage(), media);
  playerOf(room.join(), "Anna", emptyPlayerStorage(), fakeClock(), media);
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));
  const frame = within(screen.getByRole("group", { name: "Camera of Anna" }));
  await vi.waitFor(() => expect(frame.queryByRole("img", { name: "Not connected" })).toBeNull());

  media.breakLinks();

  expect(await frame.findByRole("img", { name: "Not connected" })).toBeInTheDocument();
});

test("the Moderator turns their Camera on and off, also while choosing a game", async () => {
  const user = userEvent.setup();
  const media = inMemoryMedia();
  renderModerator(inMemoryRoom().host(), emptyGameStorage(), media);
  const frame = screen.getByRole("group", { name: "Camera of the Moderator" });
  expect(frame.querySelector("video")).toBeNull();

  await user.click(screen.getByRole("button", { name: "Turn Camera on" }));
  await vi.waitFor(() =>
    expect(frame.querySelector("video")?.srcObject).toBe(media.cameras[0].picture));

  await user.click(screen.getByRole("button", { name: "Choose a game" }));
  await user.click(screen.getByRole("button", { name: "Turn Camera off" }));

  expect(frame.querySelector("video")).toBeNull();
  expect(media.cameras[0].isReleased).toBe(true);
});

test("the Moderator hears the Players and turns their microphone on and off, also while choosing a game", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  renderModerator(room.host(), emptyGameStorage(), media);
  const anna = playerOf(room.join(), "Anna", emptyPlayerStorage(), fakeClock(), media);
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));
  await vi.waitFor(() => expect(get(anna.mesh.own).takesPart).toBe(true));
  anna.mesh.turnMicrophone(true);
  const voice = await vi.waitFor(() => {
    const audio = document.querySelector("audio")!;
    expect(audio.srcObject).toBe(media.microphones[0].sound);
    return audio;
  });
  const played = vi.spyOn(HTMLMediaElement.prototype, "play");

  await user.click(screen.getByRole("button", { name: "Choose a game" }));
  await user.click(screen.getByRole("button", { name: "Turn microphone on" }));

  expect(document.querySelector("audio")).toBe(voice);
  expect(voice.srcObject).toBe(media.microphones[0].sound);
  expect(played).not.toHaveBeenCalled();
  await vi.waitFor(() =>
    expect(get(anna.mesh.others)[0].sound).toBe(media.microphones[1].sound));

  await user.click(screen.getByRole("button", { name: "Turn microphone off" }));
  expect(media.microphones[1].isReleased).toBe(true);
});

test("the Moderator sees the frame of whoever speaks lit, their own one too, and out again after the silence", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const annasClock = fakeClock();
  renderModerator(room.host(), emptyGameStorage(), media);
  const anna = playerOf(room.join(), "Anna", emptyPlayerStorage(), annasClock, media);
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));
  await vi.waitFor(() => expect(get(anna.mesh.own).takesPart).toBe(true));
  anna.mesh.turnMicrophone(true);
  await user.click(screen.getByRole("button", { name: "Turn microphone on" }));
  await vi.waitFor(() => expect(media.microphones).toHaveLength(2));
  const [annasMicrophone, moderatorsMicrophone] = media.microphones;
  const lit = () => screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => within(frame).queryByText("Speaking") !== null)
    .map((frame) => frame.getAttribute("aria-label"));
  expect(lit()).toEqual([]);

  annasMicrophone.speak(true);
  moderatorsMicrophone.speak(true);

  await vi.waitFor(() => expect(lit()).toEqual(["Camera of the Moderator", "Camera of Anna"]));

  annasMicrophone.speak(false);
  moderatorsMicrophone.speak(false);
  annasClock.advance(SPEECH_HOLD_MS);

  await vi.waitFor(() => expect(lit()).toEqual([]), { timeout: SPEECH_HOLD_MS + 1_000 });
});

test("each of several quick clicks on a button for a device counts", async () => {
  const media = inMemoryMedia();
  renderModerator(inMemoryRoom().host(), emptyGameStorage(), media);
  const microphone = screen.getByRole("button", { name: "Turn microphone on" });

  await userEvent.dblClick(microphone);
  expect(microphone).toHaveAccessibleName("Turn microphone on");

  await userEvent.tripleClick(microphone);
  expect(microphone).toHaveAccessibleName("Turn microphone off");
  await vi.waitFor(() => expect(microphone).not.toHaveClass("starting"));
});

test("the Moderator is offered to turn on the sound that the browser has blocked", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const blocked = new DOMException("no", "NotAllowedError");
  vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValueOnce(blocked);
  renderModerator(room.host(), emptyGameStorage(), media);
  playerOf(room.join(), "Anna", emptyPlayerStorage(), fakeClock(), media);
  await user.click(await screen.findByRole("button", { name: "Give Anna a Seat" }));

  await user.click(await screen.findByRole("button", { name: "Turn sound on" }));

  expect(screen.queryByRole("button", { name: "Turn sound on" })).toBeNull();
});
