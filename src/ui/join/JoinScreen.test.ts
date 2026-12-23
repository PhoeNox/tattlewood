// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { cleanup, render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { ConnectionFailed } from "../../connection/room";
import { systemClock } from "../../session/clock";
import { openPlayerSession } from "../../session/playerSession";
import {
  emptyGameStorage,
  emptyPlayerStorage,
  moderatorOf,
  playerOf,
  sharedMedia,
} from "../../session/sessions.fixtures";
import JoinScreen from "./JoinScreen.svelte";

const annasMedia = sharedMedia.adaptersOf("Anna");

test("a Player is told who sees what before anything is connected, then joins by name", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const openRoom = vi.fn(room.join);
  render(JoinScreen, { openRoom, storage: emptyPlayerStorage(), media: annasMedia });

  expect(screen.getByText(/everyone at the table can see your IP address/)).toBeVisible();
  expect(screen.getByText(/Public relays .* encrypted/)).toBeVisible();
  const join = screen.getByRole("button", { name: "Join" });
  await userEvent.type(screen.getByLabelText("Your name"), "   ");
  await userEvent.click(join);
  expect(openRoom).not.toHaveBeenCalled();

  expect(screen.getByLabelText("Your name")).toHaveAttribute("maxlength", "40");
  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");

  expect(await screen.findByText(/The Moderator will give you a Seat/)).toBeVisible();
  expect(get(moderator.arrivals).map((arrival) => arrival.playerName)).toEqual(["Anna"]);
});

test("an admitted Player sees the circle with their own Seat, until the Seat is deleted", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  render(JoinScreen, { openRoom: room.join, storage: emptyPlayerStorage(), media: annasMedia });
  playerOf(room.join(), "Ben");
  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(2));
  expect(screen.queryByRole("list", { name: "Seats" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Turn Camera on" })).toBeNull();

  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));

  const circle = await screen.findByRole("list", { name: "Seats" });
  const seats = within(circle).getAllByRole("listitem");
  expect(seats.map((seat) => within(seat).getAllByText(/./)[0].textContent)).toEqual(["Ben", "Anna"]);
  expect(within(seats[1]).getByText("you")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Choose a game" })).toBeNull();
  await vi.waitFor(() => expect(screen.queryByRole("img", { name: "Not connected" })).toBeNull());
  await userEvent.click(screen.getByRole("button", { name: "Turn Camera on" }));
  const frame = screen.getByRole("group", { name: "Camera of Anna" });
  await vi.waitFor(() => expect(frame.querySelector("video")).toBeInTheDocument());
  const annasPicture = frame.querySelector("video")?.srcObject;
  expect(get(moderator.mesh.others).map(({ picture }) => picture)).toEqual([undefined, annasPicture]);
  await userEvent.click(screen.getByRole("button", { name: "Turn microphone on" }));
  await vi.waitFor(() => expect(sharedMedia.voicesReceived()).toHaveLength(2));
  sharedMedia.breakLinks();
  expect(await screen.findAllByRole("img", { name: "Not connected" })).toHaveLength(2);

  const annaSeat = get(moderator.game).seats[1].id;
  moderator.act({ type: "deleteSeat", seat: annaSeat });

  expect(await screen.findByText(/The Moderator has removed your Seat/)).toBeVisible();
  expect(screen.queryByRole("button", { name: /^Turn / })).toBeNull();
  expect(screen.queryByRole("list", { name: "Seats" })).toBeNull();
});

test("a tab that a later one of the same Seat has replaced is silent, with disabled buttons and a note", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  moderator.mesh.turnMicrophone(true);
  const storage = emptyPlayerStorage();
  render(JoinScreen, { openRoom: room.join, storage, media: annasMedia });
  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(1));
  moderator.admit(get(moderator.arrivals)[0].id);
  await vi.waitFor(() => expect(document.querySelector("audio")).toBeInTheDocument());

  const laterTab = openPlayerSession(room.join(), storage, "Anna", systemClock, annasMedia);

  expect(await screen.findByRole("status")).toHaveTextContent(/Another tab of this Seat takes part/);
  expect(screen.getByRole("button", { name: "Turn microphone on" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Turn Camera on" })).toBeDisabled();
  expect(document.querySelector("audio")).toBeNull();
  expect(get(laterTab.mesh.own).takesPart).toBe(true);
  laterTab.close();
  moderator.close();
});

test("a seated Player hears the others without a click, or is offered to turn on the blocked sound", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  moderator.mesh.turnMicrophone(true);
  const blocked = new DOMException("no", "NotAllowedError");
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValueOnce(blocked);
  render(JoinScreen, { openRoom: room.join, storage: emptyPlayerStorage(), media: annasMedia });
  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(1));
  moderator.admit(get(moderator.arrivals)[0].id);

  const button = await screen.findByRole("button", { name: "Turn sound on" });
  const [voice] = sharedMedia.voicesReceived();
  await vi.waitFor(() => expect(document.querySelector("audio")?.srcObject).toBe(voice));
  play.mockClear();
  await userEvent.click(button);

  expect(play).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: "Turn sound on" })).toBeNull();
});

test("a seated Player is told when the Moderator has closed the Room", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  render(JoinScreen, { openRoom: room.join, storage: emptyPlayerStorage(), media: annasMedia });
  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(1));
  moderator.admit(get(moderator.arrivals)[0].id);
  await screen.findByRole("list", { name: "Seats" });

  moderator.leave();

  expect(await screen.findByRole("heading", { name: "The Room is closed" })).toBeVisible();
  expect(screen.getByText(/This Invitation is no longer valid/)).toBeVisible();
  expect(screen.queryByText(/keeps trying/)).toBeNull();
  expect(screen.queryByRole("list", { name: "Seats" })).toBeNull();
});

test.each([
  { reason: "relaysUnreachable", told: /cannot reach any of the relays/, advice: /clock/ },
  { reason: "moderatorSilent", told: /Moderator does not answer/, advice: /Room is still open/ },
  { reason: "directConnectionFailed", told: /direct connection/, advice: /TURN relay/ },
] as const)("a Player is told when $reason and what to do", async ({ reason, told, advice }) => {
  const joined = inMemoryRoom().join();
  const failure = new ConnectionFailed(reason);
  const connect = vi.fn(joined.connect).mockRejectedValueOnce(failure);
  const storage = emptyPlayerStorage();
  render(JoinScreen, { openRoom: () => ({ ...joined, connect }), storage, media: annasMedia });

  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");

  const status = await screen.findByRole("status");
  await vi.waitFor(() => expect(status).toHaveTextContent(told));
  expect(status).toHaveTextContent(advice);
  expect(status).toHaveTextContent(/keeps trying/);
});

test("a reloaded Player returns unasked and sees when the Moderator is away", async () => {
  const room = inMemoryRoom();
  const gameStorage = emptyGameStorage();
  const moderator = moderatorOf(room.host(), gameStorage);
  const storage = emptyPlayerStorage();
  render(JoinScreen, { openRoom: room.join, storage, media: annasMedia });
  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(1));
  moderator.admit(get(moderator.arrivals)[0].id);
  await screen.findByRole("list", { name: "Seats" });

  cleanup();
  render(JoinScreen, { openRoom: room.join, storage, media: annasMedia });

  expect(await screen.findByRole("list", { name: "Seats" })).toBeVisible();
  expect(get(moderator.arrivals)).toEqual([]);

  moderator.close();

  expect(await screen.findByText(/The Moderator is offline/)).toBeVisible();
  expect(screen.getByRole("list", { name: "Seats" })).toBeVisible();

  moderatorOf(room.host(), gameStorage);

  await vi.waitFor(() => expect(screen.queryByText(/The Moderator is offline/)).toBeNull());
  expect(screen.getByRole("list", { name: "Seats" })).toBeVisible();
});

test("a seated Player with the Moderator offline still uses the buttons and sees pictures and symbols of the others", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  render(JoinScreen, { openRoom: room.join, storage: emptyPlayerStorage(), media: annasMedia });
  const ben = playerOf(room.join(), "Ben");
  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(2));
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  await screen.findByRole("list", { name: "Seats" });
  await vi.waitFor(() => expect(screen.queryByRole("img", { name: "Not connected" })).toBeNull());

  moderator.close();

  expect(await screen.findByText(/The Moderator is offline/)).toBeVisible();
  const frameOfBen = screen.getByRole("group", { name: "Camera of Ben" });
  ben.mesh.turnMicrophone(true);
  ben.mesh.turnCamera(true);
  await vi.waitFor(() => expect(frameOfBen.querySelector("video")).toBeInTheDocument());
  expect(within(frameOfBen).queryByRole("img", { name: "Microphone off" })).toBeNull();
  expect(within(frameOfBen).queryByRole("img", { name: "Not connected" })).toBeNull();
  ben.mesh.turnMicrophone(false);
  expect(await within(frameOfBen).findByRole("img", { name: "Microphone off" })).toBeVisible();

  await userEvent.click(screen.getByRole("button", { name: "Turn Camera on" }));
  await userEvent.click(screen.getByRole("button", { name: "Turn microphone on" }));

  const annasPicture = () => get(ben.mesh.others).find(({ presence }) => presence.seat !== undefined)?.picture;
  await vi.waitFor(() => expect(annasPicture()).toBeDefined());
  expect(screen.getByRole("button", { name: "Turn Camera off" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Turn microphone off" })).toBeEnabled();
  const frameOfAnna = screen.getByRole("group", { name: "Camera of Anna" });
  expect(within(frameOfAnna).queryByRole("img", { name: "Microphone off" })).toBeNull();
});
