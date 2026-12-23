// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { inMemoryMedia } from "../../media/inMemoryMedia.fixtures";
import type { PlayerSession } from "../../session/playerSession";
import type { PersonId } from "../../talk/talks";
import {
  emptyGameStorage, emptyPlayerStorage, fakeClock, moderatorOf, playerOf, seatEveryone,
} from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import JoinScreen from "../join/JoinScreen.svelte";
import { renderModerator } from "../moderator/moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function seatOf(player: PlayerSession): string {
  return get(player.view)?.ownSeat ?? "";
}

function seatToken(playerName: string): HTMLElement {
  const circle = within(screen.getByRole("list", { name: "Seats" }));
  return circle.getByRole("button", { name: new RegExp(`^${playerName}`) });
}

const overlay = () => screen.queryByRole("region", { name: "Private Talk" });

async function beginTalk(asking: PlayerSession, asked: PlayerSession) {
  asking.talk({ type: "ask", to: seatOf(asked) });
  await vi.waitFor(() => expect(get(asked.talks).askedBy).toContain(seatOf(asking)));
  asked.talk({ type: "answer", from: seatOf(asking), accepted: true });
  await vi.waitFor(() => expect(get(asking.talks).ownTalk?.people).toContain(seatOf(asked)));
}

async function acceptFrom(asked: PlayerSession, from: PersonId) {
  await vi.waitFor(() => expect(get(asked.talks).askedBy).toContain(from));
  asked.talk({ type: "answer", from, accepted: true });
}

/** The screen of Anna at a table with Ben and Clara, all with their Cameras on. */
async function screenOfAnna() {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const moderator = moderatorOf(room.host(), emptyGameStorage(), fakeClock(), media);
  const join = (name: string) =>
    playerOf(room.join(), name, emptyPlayerStorage(), fakeClock(), media);
  const [ben, clara] = [join("Ben"), join("Clara")];
  const annasMedia = media.adaptersOf("Anna");
  render(JoinScreen, {
    openRoom: room.join, storage: emptyPlayerStorage(), media: annasMedia,
  });
  await user.type(screen.getByLabelText("Your name"), "Anna{Enter}");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(3));
  const annasSeat = seatEveryone(moderator)[2];
  await user.click(await screen.findByRole("button", { name: "Turn Camera on" }));
  [ben, clara].forEach((player) => player.mesh.turnCamera(true));
  await vi.waitFor(() => expect(document.querySelectorAll("video")).toHaveLength(3));
  return { user, media, moderator, ben, clara, annasSeat };
}

test("a Player asks at the panel of a Seat, sees both in the overlay once it is accepted, and returns", async () => {
  const { user, media, ben, annasSeat } = await screenOfAnna();
  await user.click(seatToken("Ben"));
  const panel = within(screen.getByRole("region", { name: "Ben" }));

  await user.click(panel.getByRole("button", { name: "Ask for a Private Talk" }));

  expect(await panel.findByText("Talk Request sent")).toBeVisible();
  expect(overlay()).toBeNull();
  expect(get(ben.talks).askedBy).toEqual([annasSeat]);

  ben.talk({ type: "answer", from: annasSeat, accepted: true });

  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  const videoOf = (name: string) =>
    talk.getByRole("group", { name: `Camera of ${name}` }).querySelector("video");
  const [annas, bens] = media.cameras.map(({ picture }) => picture);
  await vi.waitFor(() => expect(videoOf("Ben")?.srcObject).toBe(bens));
  expect(videoOf("Ben")).not.toHaveClass("mirrored");
  expect(videoOf("Anna")?.srcObject).toBe(annas);
  expect(videoOf("Anna")).toHaveClass("mirrored");
  expect(talk.queryByRole("group", { name: "Camera of Clara" })).toBeNull();

  await user.type(panel.getByLabelText("Your note"), "Has a plan");
  expect(panel.getByLabelText("Your note")).toHaveValue("Has a plan");
  await user.click(screen.getByRole("button", { name: "Turn Camera off" }));
  expect(videoOf("Anna")).toBeNull();

  await user.click(talk.getByRole("button", { name: "Back to the table" }));

  await vi.waitFor(() => expect(overlay()).toBeNull());
  expect(get(ben.talks).ownTalk?.people).toEqual([seatOf(ben)]);
});

test.each([
  { button: "Decline", talks: false },
  { button: "Accept", talks: true },
])("an asked Player sees who asks and can choose $button", async ({ button, talks }) => {
  const { user, ben, annasSeat } = await screenOfAnna();

  ben.talk({ type: "ask", to: annasSeat });
  expect(await screen.findByText("Ben would like to talk with you")).toBeVisible();
  await user.click(screen.getByRole("button", { name: button }));

  await vi.waitFor(() =>
    expect(screen.queryByText("Ben would like to talk with you")).toBeNull());
  expect(overlay() !== null).toBe(talks);
  expect(get(ben.talks).asked).toEqual([]);
});

test("a Player withdraws a Talk Request, and learns at the next one that it was declined", async () => {
  const { user, ben, annasSeat } = await screenOfAnna();
  await user.click(seatToken("Ben"));
  await user.click(screen.getByRole("button", { name: "Ask for a Private Talk" }));

  await user.click(await screen.findByRole("button", { name: "Withdraw" }));

  const ask = await screen.findByRole("button", { name: "Ask for a Private Talk" });
  await vi.waitFor(() => expect(get(ben.talks).askedBy).toEqual([]));

  await user.click(ask);
  await vi.waitFor(() => expect(get(ben.talks).askedBy).toEqual([annasSeat]));
  ben.talk({ type: "answer", from: annasSeat, accepted: false });

  expect(await screen.findByText("Ben declined your Talk Request")).toBeVisible();
});

test("the title of the tab names an open Talk Request until it is gone", async () => {
  document.title = "Tattlewood";
  const { ben, annasSeat } = await screenOfAnna();

  ben.talk({ type: "ask", to: annasSeat });

  await vi.waitFor(() => expect(document.title).toBe("Ben would like to talk with you"));

  ben.talk({ type: "withdraw", to: annasSeat });

  await vi.waitFor(() => expect(document.title).toBe("Tattlewood"));
});

/** Whose Seat is greyed out, and whose Camera frame shows a picture. */
function table() {
  const circle = within(screen.getByRole("list", { name: "Seats" }));
  const away = circle.getAllByRole("listitem")
    .filter((seat) => within(seat).queryByText("In a Private Talk") !== null)
    .map((seat) => within(seat).getAllByText(/./)[0].textContent);
  const pictures = screen.getAllByRole("group", { name: /^Camera of / })
    .filter((frame) => frame.querySelector("video") !== null)
    .map((frame) => frame.getAttribute("aria-label"));
  return { away, pictures };
}

test("a Player outside sees both Seats greyed out without a picture, and who talks there", async () => {
  const { user, ben, clara, annasSeat } = await screenOfAnna();
  expect(screen.queryByRole("region", { name: "Private Talks" })).toBeNull();

  await beginTalk(ben, clara);

  await vi.waitFor(() =>
    expect(table()).toEqual({ away: ["Ben", "Clara"], pictures: ["Camera of Anna"] }));
  expect(overlay()).toBeNull();

  await user.click(seatToken("Ben"));
  const panel = within(screen.getByRole("region", { name: "Ben" }));
  expect(panel.getByText("In a Private Talk with Clara")).toBeVisible();
  await user.click(panel.getByRole("button", { name: "Ask for a Private Talk" }));
  await vi.waitFor(() => expect(get(ben.talks).askedBy).toEqual([annasSeat]));

  const list = within(screen.getByRole("region", { name: "Private Talks" }));
  await user.click(list.getByRole("button", { name: "Clara" }));

  await vi.waitFor(() => expect(get(clara.talks).askedBy).toEqual([annasSeat]));
  const claras = list.getByRole("button", { name: "Clara" }).closest("li") as HTMLElement;
  await user.click(within(claras).getByRole("button", { name: "Withdraw" }));
  await vi.waitFor(() => expect(get(clara.talks).askedBy).toEqual([]));
});

test("holding Enter on a name is one Talk Request, so that the next one still gets through", async () => {
  const { user, ben, clara, annasSeat } = await screenOfAnna();
  await beginTalk(ben, clara);
  const list = within(await screen.findByRole("region", { name: "Private Talks" }));
  list.getByRole("button", { name: "Ben" }).focus();

  await user.keyboard("{Enter>10/}");
  await user.click(list.getByRole("button", { name: "Clara" }));

  await vi.waitFor(() => expect(get(clara.talks).askedBy).toEqual([annasSeat]));
});

test("whoever is in a talk asks more people from the overlay and is told who joins and leaves", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  onTestFinished(() => void vi.useRealTimers());
  const { user, ben, clara, annasSeat } = await screenOfAnna();
  ben.talk({ type: "ask", to: annasSeat });
  await user.click(await screen.findByRole("button", { name: "Accept" }));
  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  expect(talk.queryByRole("button", { name: "Ben" })).toBeNull();

  await user.click(talk.getByRole("button", { name: "Clara" }));

  expect(await talk.findByText("Talk Request sent")).toBeVisible();
  await acceptFrom(clara, annasSeat);
  expect(await screen.findByText("Clara joined the Private Talk")).toBeVisible();
  expect(talk.getByRole("group", { name: "Camera of Clara" })).toBeVisible();
  expect(talk.queryByRole("button", { name: "Clara" })).toBeNull();

  clara.talk({ type: "leave" });

  expect(await screen.findByText("Clara left the Private Talk")).toBeVisible();
  expect(talk.queryByRole("group", { name: "Camera of Clara" })).toBeNull();
  vi.advanceTimersByTime(5_000);
  await vi.waitFor(() => expect(screen.queryByText(/the Private Talk$/)).toBeNull());
  expect(get(ben.talks).ownTalk?.people).toHaveLength(2);
});

test("a Talk Request says what accepting would do, also once one of the two has moved", async () => {
  const { user, ben, clara, annasSeat } = await screenOfAnna();

  ben.talk({ type: "ask", to: annasSeat });

  expect(await screen.findByText("Ben would like to talk with you")).toBeVisible();

  await beginTalk(clara, ben);

  expect(await screen.findByText("Ben would like you to join them")).toBeVisible();

  clara.talk({ type: "leave" });
  clara.talk({ type: "ask", to: annasSeat });
  const claras = await screen.findByText("Clara would like to talk with you");
  await user.click(within(claras.closest("li") as HTMLElement).getByRole("button", { name: "Accept" }));

  expect(await screen.findByText("Ben would like to join you")).toBeVisible();
});

test("whoever has lost the game connection cannot be asked, although they still have a Seat", async () => {
  const { user, ben } = await screenOfAnna();
  await user.click(seatToken("Ben"));
  expect(screen.getByRole("button", { name: "Ask for a Private Talk" })).toBeEnabled();

  ben.close();

  await vi.waitFor(() =>
    expect(screen.getByRole("button", { name: "Ask for a Private Talk" })).toBeDisabled());
});

test("by night the panel of a Seat offers no Private Talk", async () => {
  const { user, moderator } = await screenOfAnna();
  await user.click(seatToken("Ben"));
  expect(screen.getByRole("button", { name: "Ask for a Private Talk" })).toBeVisible();

  moderator.act({ type: "chooseGame", ...islandPair() });
  moderator.act({ type: "showRoles" });

  await vi.waitFor(() =>
    expect(screen.queryByRole("button", { name: "Ask for a Private Talk" })).toBeNull());
});

test("the Moderator sees both Seats greyed out without a picture", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  renderModerator(room.host(), emptyGameStorage(), media);
  const [anna, ben] = ["Anna", "Ben"].map((name) =>
    playerOf(room.join(), name, emptyPlayerStorage(), fakeClock(), media));
  for (const [name, player] of [["Anna", anna], ["Ben", ben]] as const) {
    await user.click(await screen.findByRole("button", { name: `Give ${name} a Seat` }));
    await vi.waitFor(() => expect(get(player.mesh.own).takesPart).toBe(true));
    player.mesh.turnCamera(true);
  }
  await vi.waitFor(() =>
    expect(table()).toEqual({ away: [], pictures: ["Camera of Anna", "Camera of Ben"] }));

  anna.talk({ type: "ask", to: seatOf(ben) });
  await vi.waitFor(() => expect(get(ben.talks).askedBy).toEqual([seatOf(anna)]));
  ben.talk({ type: "answer", from: seatOf(anna), accepted: true });

  await vi.waitFor(() => expect(table()).toEqual({ away: ["Anna", "Ben"], pictures: [] }));
  const list = within(screen.getByRole("region", { name: "Private Talks" }));
  expect(list.getAllByRole("listitem").map((item) => item.textContent?.trim()))
    .toEqual([expect.any(String), "Anna", "Ben"]);
  await user.click(seatToken("Anna"));
  expect(screen.getByText("In a Private Talk with Ben")).toBeVisible();
});
