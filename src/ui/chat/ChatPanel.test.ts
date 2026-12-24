// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, test, vi } from "vitest";
import type { ChatLock } from "../../chat/chatRules";
import { LONGEST_CHAT_TEXT } from "../../chat/chatText";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import {
  emptyGameStorage, emptyPlayerStorage, moderatorOf, playerOf, seatEveryone, sharedMedia,
} from "../../session/sessions.fixtures";
import { theModerator } from "../../table/person";
import { currentLanguage } from "../currentLanguage.svelte";
import JoinScreen from "../join/JoinScreen.svelte";
import { renderModerator } from "../moderator/moderatorScreen.fixtures";
import ChatPanel from "./ChatPanel.svelte";
import { contextOfChats } from "./pageChats.fixtures";

beforeEach(() => currentLanguage.choose("en"));

const publicChat = () => within(screen.getByRole("region", { name: "Public Chat" }));
const field = () => publicChat().getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
const sendButton = () => publicChat().getByRole("button", { name: "Send" });
const messages = () =>
  publicChat().queryAllByRole("listitem").map((message) => message.textContent.trim());
const title = () => publicChat().getByRole("heading", { name: "Public Chat" });
const isOpen = () => publicChat().getByRole<HTMLDetailsElement>("group").open;
const newCount = () => publicChat().queryByText(/ new$/);

async function showTab(visibilityState: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibilityState);
  await fireEvent(document, new Event("visibilitychange"));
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
  const [, annasSeat] = seatEveryone(moderator);
  await screen.findByRole("region", { name: "Public Chat" });
  await user.click(title());
  return { user, host, moderator, ben, annasSeat };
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
  expect(await publicChat().findByText(/while the Moderator is offline/)).toBeVisible();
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

test("what arrives in an open Chat while the tab is in the background is read once it shows again", async () => {
  const { ben } = await screenOfAnna();
  await showTab("hidden");

  ben.write("table", "Not me");
  await vi.waitFor(() => expect(newCount()).toHaveTextContent("1 new"));
  await showTab("visible");

  await vi.waitFor(() => expect(newCount()).not.toBeInTheDocument());
});

test("what arrives while the Moderator chooses a game is read once they are back at the table", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const ben = playerOf(room.join(), "Ben");
  await user.click(await screen.findByRole("button", { name: "Give Ben a Seat" }));
  await vi.waitFor(() => expect(get(ben.chats).own).toHaveLength(1));
  await user.click(title());
  await user.click(screen.getByRole("button", { name: "Choose a game" }));

  ben.write("table", "Not me");
  await vi.waitFor(() => expect(screen.getByText("1 new")).toBeInTheDocument());
  await user.click(screen.getByRole("button", { name: "Back to the table" }));

  await vi.waitFor(() => expect(newCount()).not.toBeInTheDocument());
});

test("a message that was not delivered says so and can be sent again, unless the Chat is locked", async () => {
  const user = userEvent.setup();
  const failed = {
    id: "a", from: "s1", to: "table", senderName: "Anna", text: "Hello?", delivery: "failed",
  } as const;
  const underWay = { ...failed, id: "b", text: "Anyone?", delivery: "underWay" } as const;
  const chatWith = (lock?: ChatLock) =>
    ({ own: [{ partner: "table" as const, messages: [failed, underWay], lock, unread: 0 }] });
  const onwriteagain = vi.fn();
  const context = contextOfChats({ chats: chatWith(), onwriteagain });
  const { unmount } = render(ChatPanel, { context });

  expect(messages()).toEqual(["Anna Hello? Not delivered Send again", "Anna Anyone?"]);
  await user.click(publicChat().getByRole("button", { name: "Send again" }));
  expect(onwriteagain).toHaveBeenCalledExactlyOnceWith("a");

  unmount();
  const locked = contextOfChats({ chats: chatWith("moderatorOffline") });
  render(ChatPanel, { context: locked });
  expect(publicChat().getByRole("button", { name: "Send again" })).toBeDisabled();
});

test("lines name the Phase where messages of different ones meet, without any time of day", () => {
  const byAnna = { from: "s1", to: "table", senderName: "Anna" } as const;
  const day = { kind: "day", number: 1 } as const;
  const night = { kind: "night", number: 2 } as const;
  const written = [
    { ...byAnna, id: "a", text: "Before the game" },
    { ...byAnna, id: "b", text: "Morning", phase: day },
    { ...byAnna, id: "c", text: "Noon", phase: day },
    { ...byAnna, id: "d", text: "Under way", delivery: "underWay" as const },
    { ...byAnna, id: "e", text: "Still noon", phase: day },
    { ...byAnna, id: "f", text: "Dark", phase: night },
  ];
  const chats = { own: [{ partner: "table" as const, messages: written, unread: 0 }] };
  const context = contextOfChats({ chats });
  render(ChatPanel, { context });

  expect(messages()).toEqual([
    "Anna Before the game", "Day 1", "Anna Morning", "Anna Noon", "Anna Under way",
    "Anna Still noon", "Night 2", "Anna Dark",
  ]);
});

test("the Chat stays outside of what a Private Talk covers", async () => {
  const { ben, annasSeat, user } = await screenOfAnna();
  ben.talk({ type: "ask", to: annasSeat });
  await user.click(await screen.findByRole("button", { name: "Accept" }));
  await screen.findByRole("region", { name: "Private Talk" });

  expect(field().closest("[inert]")).toBeNull();
  await user.type(field(), "We talk{Enter}");

  await vi.waitFor(() => expect(messages()).toEqual(["Anna We talk"]));
});

test("the Moderator writes to the table at the same panel", async () => {
  const user = userEvent.setup();
  renderModerator(inMemoryRoom().host());

  await user.click(title());
  await user.type(field(), "Welcome");
  await user.click(sendButton());

  expect(messages()).toEqual(["Moderator Welcome"]);
});

test("Enter that only confirms a word of an input method sends nothing", async () => {
  const onwrite = vi.fn();
  const context = contextOfChats({ onwrite });
  render(ChatPanel, { context });
  await userEvent.type(field(), "Konnichiwa");

  await fireEvent.keyDown(field(), { key: "Enter", isComposing: true });
  // Safari ends the composition before this key, which only the old code still gives away
  await fireEvent.keyDown(field(), { key: "Enter", keyCode: 229 });

  expect(onwrite).not.toHaveBeenCalled();
  expect(field()).toHaveValue("Konnichiwa");
});

test("a Player named like the Moderator is not taken for them", () => {
  const written = { to: "table", senderName: "Moderator", text: "I am the Player" } as const;
  const messages = [
    { ...written, id: "a", from: "s1" },
    { id: "b", from: theModerator, to: "table", text: "I am the Moderator" } as const,
  ];
  const chats = { own: [{ partner: "table" as const, messages, unread: 0 }] };
  const context = contextOfChats({ chats });
  render(ChatPanel, { context });

  expect(publicChat().getByRole("note")).toHaveTextContent("Moderator I am the Moderator");
});

test.each<[ChatLock, RegExp]>([
  ["night", /nachts geschlossen/],
  ["moderatorOffline", /Spielleitung offline/],
  ["off", /ausgeschaltet/],
])("a Chat with the lock %s says why nobody can write", (lock, reason) => {
  currentLanguage.choose("de");
  const chats = { own: [{ partner: "table" as const, messages: [], lock, unread: 0 }] };
  const context = contextOfChats({ chats });
  render(ChatPanel, { context });

  expect(screen.getByRole("heading", { name: "Öffentlicher Chat" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Nachricht" })).toHaveAccessibleDescription(reason);
  expect(screen.getByRole("button", { name: "Senden" })).toBeDisabled();
});
