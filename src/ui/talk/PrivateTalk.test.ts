// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { inMemoryMedia } from "../../media/inMemoryMedia.fixtures";
import { RETRY_PAUSE_MS } from "../../media/steadyLink";
import type { PlayerSession } from "../../session/playerSession";
import { emptyGame } from "../../table/game";
import { applyModeratorAction } from "../../table/moderatorAction";
import { theModerator, type PersonId } from "../../table/person";
import {
  emptyGameStorage, emptyPlayerStorage, fakeClock, moderatorOf, playerOf, seatEveryone,
} from "../../session/sessions.fixtures";
import { seatOf } from "../../session/talkTable.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import JoinScreen from "../join/JoinScreen.svelte";
import {
  beginNomination, byDay, renderModerator, takeStep,
} from "../moderator/moderatorScreen.fixtures";
import { openDrawer, openTabs } from "../table/drawers.fixtures";
import { openSeatDetails, openSeatMenu, shownMenu } from "../table/seatMenu.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function seatToken(playerName: string): HTMLElement {
  const circle = within(screen.getByRole("list", { name: "Seats" }));
  return circle.getByRole("button", { name: new RegExp(`^${playerName}`) });
}

const overlay = () => screen.queryByRole("region", { name: "Private Talk" });

/** Where a Player writes beside the table. */
function publicMessage(): HTMLElement {
  const chat = within(screen.getByRole("region", { name: "Public Chat" }));
  return chat.getByRole("textbox", { name: "Message" });
}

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
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock, media);
  const join = (name: string) =>
    playerOf(room.join(), name, emptyPlayerStorage(), clock, media);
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
  return { user, media, clock, moderator, join, ben, clara, annasSeat };
}

test("a Player opens the menu at the Moderator's Camera frame, also with the keyboard, and asks there", async () => {
  const { user, moderator, annasSeat } = await screenOfAnna();
  const frame = screen.getByRole("button", { name: "Moderator" });
  frame.focus();

  await user.keyboard("{Enter}");

  expect(frame).toHaveAttribute("aria-expanded", "true");
  const menu = within(screen.getByRole("region", { name: "Moderator" }));
  await user.click(menu.getByRole("button", { name: "Ask for a Private Talk" }));
  expect(await menu.findByText("Talk Request sent")).toBeVisible();
  await vi.waitFor(() => expect(get(moderator.talks).askedBy).toEqual([annasSeat]));

  moderator.talk({ type: "answer", from: annasSeat, accepted: true });

  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  expect(talk.getByRole("group", { name: "Camera of the Moderator" })).toBeVisible();
  expect(talk.getByText("Moderator")).toBeVisible();
});

test("whoever is in a talk can ask the Moderator from the overlay, and is told that they joined", async () => {
  const { user, moderator, ben, annasSeat } = await screenOfAnna();
  ben.talk({ type: "ask", to: annasSeat });
  await user.click(await screen.findByRole("button", { name: "Accept" }));
  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  await user.click(talk.getByRole("button", { name: "Moderator" }));
  await vi.waitFor(() => expect(get(moderator.talks).askedBy).toEqual([annasSeat]));
  const { id } = get(ben.talks).ownTalk!;

  moderator.talk({ type: "join", talk: id });

  expect(await screen.findByText("Moderator joined the Private Talk")).toBeVisible();
  expect(talk.getByRole("group", { name: "Camera of the Moderator" })).toBeVisible();
});

test("a Player asks in the menu at a Seat, sees both in the overlay once it is accepted, and returns", async () => {
  const { user, media, ben, annasSeat } = await screenOfAnna();
  const menu = await openSeatMenu(user, "Ben");

  await user.click(menu.getByRole("button", { name: "Ask for a Private Talk" }));

  expect(await menu.findByText("Talk Request sent")).toBeVisible();
  expect(overlay()).toBeNull();
  expect(get(ben.talks).askedBy).toEqual([annasSeat]);

  ben.talk({ type: "answer", from: annasSeat, accepted: true });

  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  expect(shownMenu("Ben")).toBeUndefined();
  const videoOf = (name: string) =>
    talk.getByRole("group", { name: `Camera of ${name}` }).querySelector("video");
  const [annas, bens] = media.cameras.map(({ picture }) => picture);
  await vi.waitFor(() => expect(videoOf("Ben")?.srcObject).toBe(bens));
  expect(videoOf("Ben")).not.toHaveClass("mirrored");
  expect(videoOf("Anna")?.srcObject).toBe(annas);
  expect(videoOf("Anna")).toHaveClass("mirrored");
  expect(talk.queryByRole("group", { name: "Camera of Clara" })).toBeNull();

  await openDrawer("Chats");
  const message = publicMessage();
  await user.type(message, "Has a plan");
  expect(message).toHaveValue("Has a plan");
  await user.click(screen.getByRole("button", { name: "Turn Camera off" }));
  expect(videoOf("Anna")).toBeNull();

  await user.click(talk.getByRole("button", { name: "Back to the table" }));

  await vi.waitFor(() => expect(overlay()).toBeNull());
  expect(get(ben.talks).ownTalk?.people).toEqual([seatOf(ben)]);
});

test("the button over a picture in the talk tells what the signs in the picture mean", async () => {
  const { talk, ben } = await screenOfAnnaInTalk();
  const bensPicture = talk.getByRole("button", { name: "Make small: Ben" });
  expect(bensPicture).toHaveAttribute("title", "Microphone off\nMake small");

  ben.mesh.turnMicrophone(true);

  await vi.waitFor(() => expect(bensPicture).toHaveAttribute("title", "Make small"));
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

test("of several Talk Requests only the first is offered as what is due", async () => {
  const { user, ben, clara, annasSeat } = await screenOfAnna();
  const accepts = () => screen.queryAllByRole("button", { name: "Accept" });
  ben.talk({ type: "ask", to: annasSeat });
  await vi.waitFor(() => expect(accepts()).toHaveLength(1));
  clara.talk({ type: "ask", to: annasSeat });
  await vi.waitFor(() => expect(accepts()).toHaveLength(2));
  const [bens, claras] = accepts();
  expect(bens).toHaveClass("due");
  expect(claras).not.toHaveClass("due");

  await user.click(screen.getAllByRole("button", { name: "Decline" })[0]);

  await vi.waitFor(() => expect(accepts()).toEqual([claras]));
  expect(claras).toHaveClass("due");
});

test("a Talk Request that is accepted closes the Player's open Snapshot", async () => {
  const { user, moderator, ben, annasSeat } = await screenOfAnna();
  moderator.act({ type: "sendSnapshot", seat: annasSeat, madeAt: 0 });
  await user.click(await screen.findByRole("button", { name: "View Snapshot" }));
  ben.talk({ type: "ask", to: annasSeat });

  await user.click(await screen.findByRole("button", { name: "Accept" }));

  await screen.findByRole("region", { name: "Private Talk" });
  expect(screen.queryByRole("dialog")).toBeNull();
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
  const { user, moderator, ben, clara, annasSeat } = await screenOfAnna();
  await openDrawer("Talks");
  expect(screen.getByText("Nobody is in a Private Talk right now.")).toBeVisible();

  await beginTalk(ben, clara);

  await vi.waitFor(() =>
    expect(table()).toEqual({ away: ["Ben", "Clara"], pictures: ["Camera of Anna"] }));
  expect(overlay()).toBeNull();

  const menu = await openSeatMenu(user, "Ben");
  expect(menu.getByText("In a Private Talk with Clara")).toBeVisible();
  await user.click(menu.getByRole("button", { name: "Ask for a Private Talk" }));
  await vi.waitFor(() => expect(get(ben.talks).askedBy).toEqual([annasSeat]));

  const list = within(screen.getByRole("region", { name: "Private Talks" }));
  await user.click(list.getByRole("button", { name: "Clara" }));

  await vi.waitFor(() => expect(get(clara.talks).askedBy).toEqual([annasSeat]));
  const claras = list.getByRole("button", { name: "Clara" }).closest("li") as HTMLElement;
  await user.click(within(claras).getByRole("button", { name: "Withdraw" }));
  await vi.waitFor(() => expect(get(clara.talks).askedBy).toEqual([]));

  moderator.talk({ type: "join", talk: get(ben.talks).ownTalk!.id });

  const frame = await screen.findByRole("button", { name: "Moderator In a Private Talk" });
  expect(frame).toBeVisible();
  expect(screen.getByRole("group", { name: "Camera of the Moderator" })).toHaveClass("away");
});

test("holding Enter on a name is one Talk Request, so that the next one still gets through", async () => {
  const { user, ben, clara, annasSeat } = await screenOfAnna();
  await beginTalk(ben, clara);
  await openDrawer("Talks");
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

/** The screen of Anna, who is in a talk with Ben and Clara. */
async function screenOfAnnaInTalk() {
  const table = await screenOfAnna();
  const { user, ben, clara, annasSeat } = table;
  await beginTalk(ben, clara);
  ben.talk({ type: "ask", to: annasSeat });
  await user.click(await screen.findByRole("button", { name: "Accept" }));
  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  return { ...table, talk };
}

test("beside the large overlay M and drawer keys act, and Space does not reach the hand", async () => {
  const { user, moderator, ben, clara, annasSeat } = await screenOfAnna();
  moderator.act({ type: "chooseGame", ...islandPair() });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "nextPhase" });
  moderator.act({ type: "nominate", nominator: seatOf(ben), nominee: seatOf(clara) });
  ben.talk({ type: "ask", to: annasSeat });
  await user.click(await screen.findByRole("button", { name: "Accept" }));
  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  const raise = await screen.findByRole("button", { name: "Raise hand" });

  await user.keyboard("c m ");

  expect(openTabs()).toEqual(["Chats"]);
  await screen.findByRole("button", { name: "Turn microphone off" });
  expect(raise).toHaveAccessibleName("Raise hand");

  await user.click(talk.getByRole("button", { name: "Make small" }));
  await user.click(screen.getByText("Ben nominates Clara"));
  await user.keyboard(" ");

  expect(await screen.findByRole("button", { name: "Lower hand" })).toBeVisible();
});

test("whoever is separated from this person in a talk keeps the symbol for it, also once the connection is back", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  onTestFinished(() => void vi.useRealTimers());
  const { media, clock, talk } = await screenOfAnnaInTalk();
  const [bens, claras] = ["Ben", "Clara"].map((name) =>
    talk.getByRole("group", { name: `Camera of ${name}` }));
  await vi.waitFor(() => expect(bens.querySelector("video")).not.toBeNull());

  media.breakLinksBetween("Anna", "Ben");

  const symbolOfBen = () => within(bens).queryByRole("img", { name: "Not connected" });
  await vi.waitFor(() => expect(symbolOfBen()).toBeVisible());
  await vi.advanceTimersByTimeAsync(RETRY_PAUSE_MS);
  clock.advance(RETRY_PAUSE_MS);
  await vi.waitFor(() => expect(media.arriving("Anna", "Ben")).toBeDefined());
  expect(symbolOfBen()).toBeVisible();
  expect(bens.querySelector("video")).toBeNull();
  expect(claras.querySelector("video")).not.toBeNull();
});

test("a Player is told at the Seat and in the list whom they have no connection to, and can ask them", async () => {
  const { user, media, ben, clara, annasSeat } = await screenOfAnna();
  const hint = /^No direct connection/;
  await beginTalk(ben, clara);
  await openDrawer("Talks");
  const menu = await openSeatMenu(user, "Ben");
  const list = within(await screen.findByRole("region", { name: "Private Talks" }));
  expect(screen.queryByText(hint)).toBeNull();

  media.breakLinksBetween("Anna", "Ben");

  expect(await menu.findByText(hint)).toBeVisible();
  expect(list.getByText(hint).closest("li")).toHaveTextContent(/^Ben/);

  await user.click(menu.getByRole("button", { name: "Ask for a Private Talk" }));

  await vi.waitFor(() => expect(get(ben.talks).askedBy).toEqual([annasSeat]));
  expect(screen.queryByText(hint)).toBeNull();
});

/** jsdom ignores `inert`, so a click would reach a covered table in a test as well. */
function isCovered(element: Element | null): boolean {
  if (element === null) return false;
  return (element as HTMLElement).inert === true || isCovered(element.parentElement);
}

test.each([
  { control: "the button", small: "Make small", large: "Make large" },
  { control: "a picture", small: "Make small: Ben", large: "Make large: Ben" },
])("$control makes the overlay small and large, also by keyboard", async ({ small, large }) => {
  const { user, talk } = await screenOfAnnaInTalk();
  const videos = () =>
    screen.getByRole("region", { name: "Private Talk" }).querySelectorAll("video");
  await vi.waitFor(() => expect(videos()).toHaveLength(3));
  const shownLarge = [...videos()];
  expect(isCovered(seatToken("Ben"))).toBe(true);
  talk.getByRole("button", { name: small }).focus();

  await user.keyboard("{Enter}");

  expect(isCovered(seatToken("Ben"))).toBe(false);
  expect([...videos()]).toEqual(shownLarge);

  await user.click(talk.getByRole("button", { name: large }));

  expect(isCovered(seatToken("Ben"))).toBe(true);
  expect(talk.getByRole("button", { name: small })).toBeVisible();
});

test("a change of who is in a talk keeps the size, and every newly joined talk opens large", async () => {
  const { user, moderator, ben, clara, annasSeat } = await screenOfAnna();
  const isLarge = () => isCovered(seatToken("Ben"));
  const makeSmall = () => user.click(screen.getByRole("button", { name: "Make small" }));
  const accept = async () => user.click(await screen.findByRole("button", { name: "Accept" }));
  ben.talk({ type: "ask", to: annasSeat });
  await accept();
  await screen.findByRole("region", { name: "Private Talk" });
  await makeSmall();

  clara.talk({ type: "ask", to: annasSeat });
  await accept();
  expect(await screen.findByText("Clara joined the Private Talk")).toBeVisible();

  expect(isLarge()).toBe(false);

  await user.click(screen.getByRole("button", { name: "Back to the table" }));
  await vi.waitFor(() => expect(overlay()).toBeNull());
  ben.talk({ type: "ask", to: annasSeat });
  await accept();
  await screen.findByRole("region", { name: "Private Talk" });

  expect(isLarge()).toBe(true);

  await makeSmall();
  clara.talk({ type: "leave" });
  clara.talk({ type: "ask", to: theModerator });
  await vi.waitFor(() => expect(get(moderator.talks).askedBy).toEqual([seatOf(clara)]));
  moderator.talk({ type: "answer", from: seatOf(clara), accepted: true });
  await vi.waitFor(() => expect(get(clara.talks).ownTalk?.people).toContain(theModerator));
  expect(isLarge()).toBe(false);
  await user.click(seatToken("Clara"));
  await user.click(screen.getByRole("button", { name: "Ask for a Private Talk" }));
  await acceptFrom(clara, annasSeat);

  await vi.waitFor(() => expect(isLarge()).toBe(true));
});

test("the overlay shows no Nomination and no hand button, and the small one leaves them to the table", async () => {
  const { user, moderator, ben, clara, annasSeat } = await screenOfAnna();
  moderator.act({ type: "chooseGame", ...islandPair() });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "nextPhase" });
  moderator.act({ type: "nominate", nominator: seatOf(ben), nominee: seatOf(clara) });
  ben.talk({ type: "ask", to: annasSeat });
  await user.click(await screen.findByRole("button", { name: "Accept" }));
  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  const raise = await screen.findByRole("button", { name: "Raise hand" });
  expect(talk.queryByRole("button", { name: "Raise hand" })).toBeNull();
  expect(screen.getByText("Ben nominates Clara")).toBeInTheDocument();
  expect(talk.queryByText("Ben nominates Clara")).toBeNull();
  expect(isCovered(raise)).toBe(true);

  await user.click(talk.getByRole("button", { name: "Make small" }));
  expect(isCovered(raise)).toBe(false);
  await user.click(raise);

  expect(await screen.findByRole("button", { name: "Lower hand" })).toBeVisible();
  expect(overlay()).not.toBeNull();
});

test("from 5 people on the own picture is the small one in a corner", async () => {
  const { user, moderator, join, ben, annasSeat, talk } = await screenOfAnnaInTalk();
  const inCorner = () => talk.getAllByRole("figure")
    .filter((figure) => figure.classList.contains("corner"))
    .map((figure) => figure.querySelector("figcaption")?.textContent);
  const dora = join("Dora");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(1));
  seatEveryone(moderator);
  await vi.waitFor(() => expect(get(dora.mesh.own).takesPart).toBe(true));
  moderator.talk({ type: "join", talk: get(ben.talks).ownTalk!.id });
  await vi.waitFor(() => expect(talk.getAllByRole("figure")).toHaveLength(4));
  expect(inCorner()).toEqual([]);

  dora.talk({ type: "ask", to: annasSeat });
  await user.click(await screen.findByRole("button", { name: "Accept" }));

  await vi.waitFor(() => expect(talk.getAllByRole("figure")).toHaveLength(5));
  expect(inCorner()).toEqual(["Anna"]);
});

/** Anna has asked Ben, who has not answered yet, and has Ben's menu open. */
async function screenOfAnnaWhoAsked() {
  const table = await screenOfAnna();
  const { user, ben, annasSeat } = table;
  await user.click(seatToken("Ben"));
  await user.click(screen.getByRole("button", { name: "Ask for a Private Talk" }));
  await vi.waitFor(() => expect(get(ben.talks).askedBy).toEqual([annasSeat]));
  return table;
}

test("the keyboard focus goes into the overlay when a talk closes the Snapshot that had it", async () => {
  const { user, moderator, ben, annasSeat } = await screenOfAnnaWhoAsked();
  moderator.act({ type: "sendSnapshot", seat: annasSeat, madeAt: 0 });
  await user.click(await screen.findByRole("button", { name: "View Snapshot" }));
  expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);

  ben.talk({ type: "answer", from: annasSeat, accepted: true });

  const talk = await screen.findByRole("region", { name: "Private Talk" });
  await vi.waitFor(() => expect(talk).toHaveFocus());
});

test("whoever types beside the table keeps the keyboard focus when a talk begins", async () => {
  const { user, ben, annasSeat } = await screenOfAnnaWhoAsked();
  await openDrawer("Chats");
  const message = publicMessage();
  await user.type(message, "Has");

  ben.talk({ type: "answer", from: annasSeat, accepted: true });
  await screen.findByRole("region", { name: "Private Talk" });
  await user.keyboard(" a plan");

  expect(message).toHaveFocus();
  expect(message).toHaveValue("Has a plan");
});

test.each(["deleted", "given away"])("whoever left because their Seat is %s is told by name", async (event) => {
  const { moderator, join, clara } = await screenOfAnnaInTalk();
  const seat = seatOf(clara);

  if (event === "deleted") {
    moderator.act({ type: "deleteSeat", seat });
  } else {
    join("Dora");
    await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(1));
    moderator.admit(get(moderator.arrivals)[0].id, seat);
  }

  const circle = within(screen.getByRole("list", { name: "Seats" }));
  await vi.waitFor(() => expect(circle.queryByRole("button", { name: /^Clara/ })).toBeNull());
  expect(screen.getByText("Clara left the Private Talk")).toBeVisible();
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
    expect(screen.getByText("This person is offline.")).toBeVisible());
  expect(screen.queryByRole("button", { name: "Ask for a Private Talk" })).toBeNull();
});

test("by night the menu at a Seat offers a Player nothing, and keeps the focus", async () => {
  const { user, moderator } = await screenOfAnna();
  await user.click(seatToken("Ben"));
  expect(screen.getByRole("button", { name: "Ask for a Private Talk" })).toBeVisible();

  moderator.act({ type: "chooseGame", ...islandPair() });
  moderator.act({ type: "showRoles" });

  await vi.waitFor(() =>
    expect(screen.queryByRole("button", { name: "Ask for a Private Talk" })).toBeNull());
  expect(screen.getByText("Nothing is possible here right now.")).toBeVisible();
  expect(shownMenu("Ben")).toHaveFocus();
});

test("a menu does not outlive the Player it was opened for", async () => {
  const { user, moderator, join, ben, clara } = await screenOfAnna();
  await openSeatMenu(user, "Ben");
  ben.close();
  join("Dora");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(1));

  moderator.admit(get(moderator.arrivals)[0].id, seatOf(ben));

  await vi.waitFor(() => expect(seatToken("Dora")).toBeVisible());
  expect(shownMenu("Dora")).toBeUndefined();
  await vi.waitFor(() => expect(seatToken("Dora")).toHaveFocus());

  await openSeatMenu(user, "Clara");
  moderator.act({ type: "deleteSeat", seat: seatOf(clara) });

  await vi.waitFor(() => expect(screen.getByRole("list", { name: "Seats" })).toHaveFocus());
  expect(shownMenu("Clara")).toBeUndefined();
});

test("the Moderator sees both Seats greyed out without a picture", async () => {
  const { user, anna, ben } = await screenOfModerator();
  await vi.waitFor(() =>
    expect(table()).toEqual({ away: [], pictures: ["Camera of Anna", "Camera of Ben"] }));

  await beginTalk(anna, ben);

  await vi.waitFor(() => expect(table()).toEqual({ away: ["Anna", "Ben"], pictures: [] }));
  await openDrawer("Talks");
  const list = within(screen.getByRole("region", { name: "Private Talks" }));
  expect(list.getAllByRole("listitem").map((item) => item.textContent?.trim()))
    .toEqual([expect.any(String), "Anna", "Ben"]);
  await user.click(seatToken("Anna"));
  expect(screen.getByText("In a Private Talk with Ben")).toBeVisible();
});

/** The screen of the Moderator, at first by day, with Anna and Ben, all with their Cameras on. */
async function screenOfModerator(game = byDay()) {
  document.title = "Tattlewood";
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const gameStorage = emptyGameStorage();
  gameStorage.keepGame(game);
  renderModerator(room.host(), gameStorage, media);
  const join = (name: string) =>
    playerOf(room.join(), name, emptyPlayerStorage(), fakeClock(), media);
  const [anna, ben] = ["Anna", "Ben"].map(join);
  for (const [name, player] of [["Anna", anna], ["Ben", ben]] as const) {
    await user.click(await screen.findByRole("button", { name: `Give ${name} a Seat` }));
    await vi.waitFor(() => expect(get(player.mesh.own).takesPart).toBe(true));
    player.mesh.turnCamera(true);
  }
  return { user, join, anna, ben, gameStorage };
}

test("the Moderator asks in the menu at a Seat, is told of a Talk Request, and accepts it", async () => {
  const { user, anna, ben } = await screenOfModerator();
  const seats = within(screen.getByRole("list", { name: "Seats" }));
  await user.click(seats.getByRole("button", { name: /^Ben/ }));

  await user.click(screen.getByRole("button", { name: "Ask for a Private Talk" }));

  await vi.waitFor(() => expect(get(ben.talks).askedBy).toEqual([theModerator]));
  anna.talk({ type: "ask", to: theModerator });
  expect(await screen.findByText("Anna would like to talk with you")).toBeVisible();
  expect(document.title).toBe("Anna would like to talk with you");

  await user.click(screen.getByRole("button", { name: "Accept" }));

  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  const own = talk.getByRole("group", { name: "Camera of the Moderator" });
  expect(talk.getByRole("group", { name: "Camera of Anna" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Turn Camera on" }));
  await vi.waitFor(() => expect(own.querySelector("video")).toHaveClass("mirrored"));
});

test("the Moderator joins a talk from the list, runs the game beside a small overlay, and returns", async () => {
  const { user, anna, ben } = await screenOfModerator();
  await beginTalk(anna, ben);
  await openDrawer("Talks");
  const list = within(await screen.findByRole("region", { name: "Private Talks" }));

  await user.click(list.getByRole("button", { name: "Join" }));

  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  expect(talk.getByRole("group", { name: "Camera of Anna" })).toBeVisible();
  expect(talk.getByRole("group", { name: "Camera of Ben" })).toBeVisible();
  expect(list.queryByRole("button", { name: "Join" })).toBeNull();
  await vi.waitFor(() => expect(get(anna.talks).ownTalk?.people).toContain(theModerator));

  await user.click(talk.getByRole("button", { name: "Back to the table" }));

  await vi.waitFor(() => expect(overlay()).toBeNull());
  await user.click(list.getByRole("button", { name: "Join" }));
  await screen.findByRole("region", { name: "Private Talk" });

  await user.click(screen.getByRole("button", { name: "Make small" }));
  await takeStep("Begin Night 2");

  await vi.waitFor(() => expect(overlay()).toBeNull());
});

test("a talk that begins while the Moderator chooses a game closes that choice, so that it is seen", async () => {
  const { user, anna } = await screenOfModerator(emptyGame);
  anna.talk({ type: "ask", to: theModerator });
  const accept = await screen.findByRole("button", { name: "Accept" });
  await user.click(screen.getByRole("button", { name: "Choose a game" }));

  await user.click(accept);

  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  expect(talk.getByRole("group", { name: "Camera of Anna" })).toBeVisible();
  expect(talk.getByRole("button", { name: "Back to the table" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Choose a game" })).toBeNull();
  await vi.waitFor(() =>
    expect(screen.getByRole("region", { name: "Private Talk" })).toHaveFocus());
});

test("a talk that begins ends the entering of a nomination, which it would cover", async () => {
  const { user, anna } = await screenOfModerator();
  anna.talk({ type: "ask", to: theModerator });
  const accept = await screen.findByRole("button", { name: "Accept" });
  await beginNomination(user, "Anna");
  expect(screen.getByRole("heading", { name: "Whom does Anna nominate?" })).toBeVisible();

  await user.click(accept);

  await screen.findByRole("region", { name: "Private Talk" });
  expect(screen.queryByRole("heading", { name: "Whom does Anna nominate?" })).toBeNull();
});

test("a weight still being typed outlasts other news and counts once a talk closes the menu", async () => {
  const day = byDay([{ id: "s1", playerName: "Clara" }, { id: "s2", playerName: "Dora" }]);
  const nominate = { type: "nominate", nominator: "s1", nominee: "s2" } as const;
  const { user, anna, ben, gameStorage } = await screenOfModerator(
    applyModeratorAction(day, nominate, Math.random),
  );
  const nomination = () => gameStorage.game()!.nominations[0];
  const annas = await openSeatMenu(user, "Anna");
  await user.click(annas.getByRole("button", { name: "Ask for a Private Talk" }));
  const menu = await openSeatDetails(user, "Clara");
  const weight = menu.getByRole("spinbutton", { name: "Weight" });
  await user.clear(weight);
  await user.type(weight, "12");

  const attempt = gameStorage.game()!.voteAttempt;
  ben.act({ type: "raiseHand", raised: true, attempt });
  await vi.waitFor(() => expect(nomination().votes).toHaveLength(1));
  expect(weight).toHaveValue(12);
  await acceptFrom(anna, theModerator);

  await screen.findByRole("region", { name: "Private Talk" });
  expect(shownMenu("Clara")).toBeUndefined();
  expect(nomination().votes).toContainEqual(expect.objectContaining({ seat: "s1", weight: 12 }));
});

test("before a game the Moderator in a talk is told who waits beside the overlay, and can admit them", async () => {
  const { user, join, anna } = await screenOfModerator(emptyGame);
  anna.talk({ type: "ask", to: theModerator });
  await user.click(await screen.findByRole("button", { name: "Accept" }));
  await screen.findByRole("region", { name: "Private Talk" });

  join("Clara");

  const admit = await screen.findByRole("button", { name: "Give Clara a Seat" });
  expect(isCovered(admit)).toBe(false);
  await user.click(admit);
  expect(seatToken("Clara")).toBeInTheDocument();
});

test("in a talk only a newcomer closes the choice of a game that the Moderator opened, no other news", async () => {
  const { user, anna, ben } = await screenOfModerator(emptyGame);
  anna.talk({ type: "ask", to: theModerator });
  await user.click(await screen.findByRole("button", { name: "Accept" }));
  await user.click(await screen.findByRole("button", { name: "Make small" }));
  await user.click(screen.getByRole("button", { name: "Choose a game" }));

  ben.talk({ type: "ask", to: theModerator });
  expect(await screen.findByText("Ben would like to join you")).toBeVisible();

  expect(screen.getByRole("heading", { name: "Choose a game" })).toBeVisible();

  await beginTalk(ben, anna);

  expect(await screen.findByText("Ben joined the Private Talk")).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Choose a game" })).toBeNull();
});

test("joining a talk closes the Moderator's open Snapshot, and one opened again in it closes with a newcomer", async () => {
  const day = byDay([{ id: "s1", playerName: "Clara" }]);
  const sent = applyModeratorAction(day, { type: "sendSnapshot", seat: "s1", madeAt: 0 }, Math.random);
  const { user, anna, ben } = await screenOfModerator(sent);
  await openDrawer("History");
  await user.click(await screen.findByRole("button", { name: "View Snapshot" }));
  await beginTalk(anna, ben);
  expect(screen.getByRole("dialog", { name: "Snapshot" })).toBeVisible();

  await openDrawer("Talks");
  await user.click(screen.getByRole("button", { name: "Join" }));

  await screen.findByRole("region", { name: "Private Talk" });
  expect(screen.queryByRole("dialog")).toBeNull();

  await user.click(screen.getByRole("button", { name: "View Snapshot" }));
  anna.talk({ type: "leave" });

  expect(await screen.findByText("Anna left the Private Talk")).toBeVisible();
  expect(screen.getByRole("dialog", { name: "Snapshot" })).toBeVisible();

  await beginTalk(anna, ben);

  expect(await screen.findByText("Anna joined the Private Talk")).toBeVisible();
  expect(screen.queryByRole("dialog")).toBeNull();
  await vi.waitFor(() =>
    expect(screen.getByRole("region", { name: "Private Talk" })).toHaveFocus());
});

test.each([
  { opener: /^Role of Ben/, dialog: "Who is Ben?" },
  { opener: "Add a note for Ben", dialog: "Note for Ben" },
])("a talk that begins closes the Player's \"$dialog\", which would hide who is in it", async (at) => {
  const { user, moderator, ben, annasSeat } = await screenOfAnna();
  moderator.act({ type: "chooseGame", ...islandPair() });
  await user.click(await screen.findByRole("button", { name: at.opener }));
  expect(screen.getByRole("dialog", { name: at.dialog })).toBeVisible();

  ben.talk({ type: "ask", to: annasSeat });
  await vi.waitFor(() => expect(get(ben.talks).asked).toContain(annasSeat));
  await user.click(await screen.findByRole("button", { name: "Accept", hidden: true }));

  await screen.findByRole("region", { name: "Private Talk" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a note half typed as a talk begins is offered again after the talk", async () => {
  const { user, ben, annasSeat } = await screenOfAnna();
  const plus = () => screen.getByRole("button", { name: "Add a note for Ben" });
  const field = () => screen.getByRole("textbox", { name: "New note" });
  await user.click(plus());
  await user.type(field(), "Claims the");

  ben.talk({ type: "ask", to: annasSeat });
  await vi.waitFor(() => expect(get(ben.talks).asked).toContain(annasSeat));
  await user.click(await screen.findByRole("button", { name: "Accept", hidden: true }));
  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(talk.getByRole("button", { name: "Back to the table" }));
  await vi.waitFor(() => expect(overlay()).toBeNull());
  await user.click(plus());

  expect(field()).toHaveValue("Claims the");
});

const byNight = () => applyModeratorAction(byDay(), { type: "nextPhase" }, Math.random);

test("by night the Moderator asks a Player and sees them in the overlay, the list and at the Seat", async () => {
  const { user, anna } = await screenOfModerator(byNight());
  await user.click(screen.getByRole("button", { name: "Turn Camera on" }));
  await user.click(seatToken("Anna"));

  await user.click(screen.getByRole("button", { name: "Ask for a Private Talk" }));
  await acceptFrom(anna, theModerator);

  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  await vi.waitFor(() => expect(table()).toEqual({
    away: ["Anna"], pictures: ["Camera of the Moderator", "Camera of Anna"],
  }));
  await openDrawer("Talks");
  const list = within(screen.getByRole("region", { name: "Private Talks" }));
  expect(list.getAllByRole("listitem").map((item) => item.textContent?.trim()))
    .toEqual([expect.any(String), "Moderator", "Anna"]);
  expect(talk.getByRole("button", { name: "Ben" })).toBeEnabled();
});

test("by night a Player in the Moderator's talk sees no list of talks, and the table as at night", async () => {
  const { user, moderator, annasSeat } = await screenOfAnna();
  moderator.act({ type: "chooseGame", ...islandPair() });
  moderator.act({ type: "showRoles" });
  moderator.mesh.turnCamera(true);
  moderator.talk({ type: "ask", to: annasSeat });

  await user.click(await screen.findByRole("button", { name: "Accept" }));

  const talk = within(await screen.findByRole("region", { name: "Private Talk" }));
  await vi.waitFor(() => expect(table()).toEqual({
    away: [], pictures: ["Camera of the Moderator", "Camera of Anna"],
  }));
  await openDrawer("Talks");
  const talks = within(screen.getByRole("region", { name: "Private Talks" }));
  expect(talks.getByText("By night you are not told who is in a Private Talk.")).toBeVisible();
  expect(talks.queryByRole("listitem")).toBeNull();
  expect(talk.queryByRole("button", { name: "Ben" })).toBeNull();
  expect(talk.queryByText("Night: nobody sees you")).toBeNull();
  await user.click(talk.getByRole("button", { name: "Make small" }));
  const atTable = (name: string) => within(screen
    .getAllByRole("group", { name })
    .filter((frame) => overlay()?.contains(frame) === false)[0]);
  expect(atTable("Camera of Anna").getByText("Night: nobody sees you")).toBeVisible();
  expect(atTable("Camera of the Moderator").queryByText("Night: nobody sees you")).toBeNull();
});
