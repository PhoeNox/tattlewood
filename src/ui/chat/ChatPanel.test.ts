// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, test, vi } from "vitest";
import type { ChatLock } from "../../chat/chatRules";
import { LONGEST_CHAT_TEXT } from "../../chat/chatText";
import type { ChatSettings, PlayerChatSettings } from "../../content/chatSettings";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import type { ModeratorSession } from "../../session/moderatorSession";
import {
  emptyGameStorage, emptyPlayerStorage, moderatorOf, playerOf, seatEveryone, sharedMedia,
} from "../../session/sessions.fixtures";
import { seatOf } from "../../session/talkTable.fixtures";
import { theModerator } from "../../table/person";
import { currentLanguage } from "../currentLanguage.svelte";
import JoinScreen from "../join/JoinScreen.svelte";
import { renderModerator } from "../moderator/moderatorScreen.fixtures";
import { openDrawer } from "../table/drawers.fixtures";
import { openSeatDetails, shownMenu } from "../table/seatMenu.fixtures";
import ChatPanel from "./ChatPanel.svelte";
import { contextOfChats } from "./pageChats.fixtures";

beforeEach(() => currentLanguage.choose("en"));

/** Not the menu at a Seat, which has the name of its Player as well. */
const chat = (name = "Public Chat") => {
  const panel = within(screen.getByRole("region", { name: "Chats" }));
  return within(panel.getByRole("region", { name }));
};
const field = (name?: string) =>
  chat(name).getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
const sendButton = () => chat().getByRole("button", { name: "Send" });
const messages = (name?: string) =>
  chat(name).queryAllByRole("listitem").map((message) => message.textContent.trim());
const title = (name = "Public Chat") => chat(name).getByRole("heading", { name });
const isOpen = (name?: string) => chat(name).getByRole<HTMLDetailsElement>("group").open;
const newCount = (name?: string) => chat(name).queryByText(/ new$/);

function setChats(moderator: ModeratorSession, changed: Partial<ChatSettings>) {
  const settings = { ...get(moderator.game).chatSettings, ...changed };
  moderator.act({ type: "changeChatSettings", settings });
}

/** The screen of Anna at a table with Ben. */
async function screenOfAnna() {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const gameStorage = emptyGameStorage();
  const host = () => moderatorOf(room.host(), gameStorage);
  const moderator = host();
  const ben = playerOf(room.join(), "Ben");
  const annasMedia = sharedMedia.adaptersOf("Anna");
  render(JoinScreen, { openRoom: room.join, storage: emptyPlayerStorage(), media: annasMedia });
  await user.type(screen.getByLabelText("Your name"), "Anna{Enter}");
  await vi.waitFor(() => expect(get(moderator.arrivals)).toHaveLength(2));
  seatEveryone(moderator);
  await screen.findByRole("list", { name: "Seats" });
  await openDrawer("Chats");
  await user.click(title());
  return { user, host, moderator, ben };
}

test("a Player writes at the panel and reads what others wrote, as plain text with the sender's name", async () => {
  const { user, moderator, ben } = await screenOfAnna();
  expect(sendButton()).toBeDisabled();

  await user.type(field(), "Who was awake?{Shift>}{Enter}{/Shift}Tell me{Enter}");
  await vi.waitFor(() => expect(messages()).toHaveLength(1));
  moderator.write("table", "It is noon");
  ben.write("table", "<b>Not me</b>");

  await vi.waitFor(() => expect(messages()).toEqual([
    "Anna Who was awake?\nTell me", "Moderator It is noon", "Ben <b>Not me</b>",
  ]));
  expect(field()).toHaveValue("");
  expect(field()).toHaveAttribute("maxlength", String(LONGEST_CHAT_TEXT));
});

test("while the Moderator is offline the Chat says so and keeps what was typed until it can be sent", async () => {
  const { user, host, moderator, ben } = await screenOfAnna();
  ben.write("table", "Not me");
  await vi.waitFor(() => expect(messages()).toHaveLength(1));
  await user.type(field(), "Are you still");

  moderator.close();
  expect(await chat().findByText(/while the Moderator is offline/)).toBeVisible();
  await user.type(field(), "{Enter}");

  expect(sendButton()).toBeDisabled();
  expect(field()).toHaveAttribute("readonly");
  expect(field()).toHaveValue("Are you still");
  expect(messages()).toEqual(["Ben Not me"]);

  const returned = host();
  await vi.waitFor(() => expect(sendButton()).toBeEnabled());
  await user.type(field(), " there?");
  await user.click(sendButton());

  await vi.waitFor(() => expect(messages()).toEqual(["Ben Not me", "Anna Are you still there?"]));
  expect(get(returned.chats).own[0].messages).toHaveLength(2);
});

test("the closed Chat counts the new messages of others until it is opened", async () => {
  const { user, moderator, ben } = await screenOfAnna();

  await user.click(title());
  expect(isOpen()).toBe(false);
  ben.write("table", "Not me");
  moderator.write("table", "It is noon");
  await vi.waitFor(() => expect(newCount()).toHaveTextContent("2 new"));

  await user.click(title());
  await vi.waitFor(() => expect(newCount()).not.toBeInTheDocument());
  ben.write("table", "Really");
  await vi.waitFor(() => expect(messages()).toHaveLength(3));
  expect(newCount()).not.toBeInTheDocument();

  await user.click(title());
  ben.write("table", "Believe me");
  await vi.waitFor(() => expect(newCount()).toHaveTextContent("1 new"));
});

test("a message that was not delivered says so and can be sent again, unless the Chat is locked", async () => {
  const user = userEvent.setup();
  const failed = {
    id: "a", from: "s1", to: "table", senderName: "Anna", text: "Hello?", delivery: "failed",
  } as const;
  const underWay = { ...failed, id: "b", text: "Anyone?", delivery: "underWay" } as const;
  const chatWith = (lock?: ChatLock) => ({
    own: [{ partner: "table" as const, messages: [failed, underWay], lock, unread: 0 }],
    readAlong: [],
  });
  const writeAgain = vi.fn();
  const context = contextOfChats({ chats: chatWith(), writeAgain });
  const { unmount } = render(ChatPanel, { context });

  expect(messages()).toEqual(["Anna Hello? Not delivered Send again", "Anna Anyone?"]);
  await user.click(chat().getByRole("button", { name: "Send again" }));
  expect(writeAgain).toHaveBeenCalledExactlyOnceWith("a");

  unmount();
  const locked = contextOfChats({ chats: chatWith("moderatorOffline") });
  render(ChatPanel, { context: locked });
  expect(chat().getByRole("button", { name: "Send again" })).toBeDisabled();
});

test("a Player named like the Moderator is not taken for them", () => {
  const written = { to: "table", senderName: "Moderator", text: "I am the Player" } as const;
  const messages = [
    { ...written, id: "a", from: "s1" },
    { id: "b", from: theModerator, to: "table", text: "I am the Moderator" } as const,
  ];
  const chats = { own: [{ partner: "table" as const, messages, unread: 0 }], readAlong: [] };
  const context = contextOfChats({ chats });
  render(ChatPanel, { context });

  expect(chat().getByRole("note")).toHaveTextContent("Moderator I am the Moderator");
});

/** The screen of the Moderator with Anna and Ben at the table. */
async function screenOfTheModerator() {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const anna = playerOf(room.join(), "Anna");
  const ben = playerOf(room.join(), "Ben");
  for (const name of ["Anna", "Ben"]) {
    await user.click(await screen.findByRole("button", { name: `Give ${name} a Seat` }));
  }
  await vi.waitFor(() => expect(get(ben.chats).own).toHaveLength(3));
  await openDrawer("Chats");
  return { user, room, anna, ben };
}

test("the list shows each Chat with its own number of new messages, and one Chat is open at a time", async () => {
  const { user, anna, ben } = await screenOfTheModerator();

  anna.write(theModerator, "May I?");
  anna.write(theModerator, "Please");
  ben.write(theModerator, "What?");
  await vi.waitFor(() => expect(newCount("Ben")).toHaveTextContent("1 new"));
  expect(newCount("Anna")).toHaveTextContent("2 new");
  expect(newCount()).not.toBeInTheDocument();

  await user.click(title("Anna"));
  await vi.waitFor(() => expect(newCount("Anna")).not.toBeInTheDocument());
  expect(messages("Anna")).toEqual(["Anna May I?", "Anna Please"]);
  expect(newCount("Ben")).toHaveTextContent("1 new");
  await user.click(title("Ben"));

  await vi.waitFor(() => expect(isOpen("Anna")).toBe(false));
  expect(isOpen("Ben")).toBe(true);
});

test("what was typed for a Player does not stay for whoever gets their Seat", async () => {
  const { user, room, anna } = await screenOfTheModerator();
  await user.click(title("Anna"));
  await user.type(field("Anna"), "You are the only one I tell");

  anna.close();
  playerOf(room.join(), "Dora");
  await openSeatDetails(user, "Anna");
  await user.click(await screen.findByRole("button", { name: "Hand the Seat over to Dora" }));

  expect(field("Dora")).toHaveValue("");
});

test("the Moderator begins a Chat from the menu at a Seat", async () => {
  const { user, ben } = await screenOfTheModerator();
  await user.click(screen.getByRole("button", { name: "Ben" }));

  await user.click(screen.getByRole("button", { name: "Write" }));
  expect(field("Ben")).toHaveFocus();
  expect(shownMenu("Ben")).toBeUndefined();
  await user.keyboard("You forgot something{Enter}");

  expect(isOpen("Ben")).toBe(true);
  await vi.waitFor(() => expect(get(ben.chats).own[1].messages).toMatchObject([
    { text: "You forgot something" },
  ]));
});

function setReadBy(moderator: ModeratorSession, readBy: PlayerChatSettings["readBy"]) {
  const { players } = get(moderator.game).chatSettings;
  setChats(moderator, { players: { ...players, readBy } });
}

test("each Player Chat says whether the Moderator reads it, and a change shows in it as a line of its own", async () => {
  const { user, host, moderator } = await screenOfAnna();
  const panel = within(screen.getByRole("region", { name: "Chats" }));
  await user.click(title("Ben"));
  await vi.waitFor(() => expect(field("Ben")).not.toHaveAttribute("readonly"));
  await user.type(field("Ben"), "First{Enter}");
  await vi.waitFor(() => expect(messages("Ben")).toEqual(["Anna First"]));
  expect(chat("Ben").getByText("The Moderator reads this Chat.")).toBeVisible();
  expect(panel.getByText("Player Chats: the Moderator reads them")).toBeVisible();

  setReadBy(moderator, "theTwo");
  await vi.waitFor(() => expect(messages("Ben")).toEqual([
    "Anna First", "The Moderator does not read along from here",
  ]));
  expect(chat("Ben").getByText("The Moderator does not read this Chat.")).toBeVisible();
  expect(panel.getByText("Player Chats: the Moderator does not read them")).toBeVisible();
  await user.type(field("Ben"), "Second{Enter}");
  await vi.waitFor(() => expect(messages("Ben")).toEqual([
    "Anna First", "The Moderator does not read along from here", "Anna Second",
  ]));

  setReadBy(moderator, "moderatorToo");
  await vi.waitFor(
    () => expect(messages("Ben").at(-1)).toBe("The Moderator reads along from here"),
  );
  const waiting = /^What the Moderator reads here reaches them once/;
  expect(chat("Ben").queryByText(waiting)).not.toBeInTheDocument();
  moderator.close();
  expect(await chat("Ben").findByText(waiting)).toBeVisible();
  host();
  await vi.waitFor(() => expect(chat("Ben").queryByText(waiting)).not.toBeInTheDocument());
  await user.click(title());
  expect(chat().queryByText(/reads? (along|this Chat)/)).not.toBeInTheDocument();
});

test("the Moderator finds the Chats they read along in a group of their own, folded in, without a count and with no field", async () => {
  const { user, anna, ben } = await screenOfTheModerator();
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  const lockOf = () => get(anna.chats).own.find(({ partner }) => partner === bensSeat)!.lock;
  expect(screen.queryByRole("region", { name: "Chats you read along" })).not.toBeInTheDocument();

  await vi.waitFor(() => expect(lockOf()).toBeUndefined());
  anna.write(bensSeat, "Meet me at the harbour");
  const group = within(await screen.findByRole("region", { name: "Chats you read along" }));
  await vi.waitFor(() => expect(get(ben.chats).own[2].messages).toHaveLength(1));
  ben.write(annasSeat, "At dusk");

  const details = group.getByRole("heading", { name: "Chats you read along" }).closest("details")!;
  expect(details.open).toBe(false);
  expect(group.queryByText(/ new$/)).not.toBeInTheDocument();
  await user.click(group.getByRole("heading", { name: "Chats you read along" }));
  await user.click(group.getByRole("heading", { name: "Anna and Ben" }));
  await vi.waitFor(() => expect(
    group.getAllByRole("listitem").map((message) => message.textContent.trim()),
  ).toEqual(["Anna Meet me at the harbour", "Ben At dusk"]));
  expect(group.queryByRole("textbox")).not.toBeInTheDocument();
  expect(group.queryByRole("button")).not.toBeInTheDocument();
});
