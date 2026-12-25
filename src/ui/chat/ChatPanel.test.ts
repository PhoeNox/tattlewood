// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, test, vi } from "vitest";
import type { ChatLock } from "../../chat/chatRules";
import type { ChatPartner } from "../../chat/chats";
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

async function showTab(visibilityState: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibilityState);
  await fireEvent(document, new Event("visibilitychange"));
}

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
  const [, annasSeat] = seatEveryone(moderator);
  await screen.findByRole("list", { name: "Seats" });
  await openDrawer("Chats");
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
  await vi.waitFor(() => expect(get(ben.chats).own).toHaveLength(2));
  await openDrawer("Chats");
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
  const own = [{ partner: "table" as const, messages: written, unread: 0 }];
  const chats = { own, readAlong: [] };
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
  await openDrawer("Chats");

  await user.click(title());
  await user.type(field(), "Welcome");
  await user.click(sendButton());

  expect(messages()).toEqual(["Moderator Welcome"]);
});

test("Enter that only confirms a word of an input method sends nothing", async () => {
  const write = vi.fn();
  const context = contextOfChats({ write });
  render(ChatPanel, { context });
  await userEvent.type(field(), "Konnichiwa");

  await fireEvent.keyDown(field(), { key: "Enter", isComposing: true });
  // Safari ends the composition before this key, which only the old code still gives away
  await fireEvent.keyDown(field(), { key: "Enter", keyCode: 229 });

  expect(write).not.toHaveBeenCalled();
  expect(field()).toHaveValue("Konnichiwa");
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

test.each<[ChatPartner, string, ChatLock, RegExp]>([
  ["table", "Öffentlicher Chat", "night", /öffentliche Chat ist nachts geschlossen/],
  ["table", "Öffentlicher Chat", "moderatorOffline", /Spielleitung offline/],
  ["table", "Öffentlicher Chat", "off", /öffentliche Chat ist ausgeschaltet/],
  ["moderator", "Chat mit der Spielleitung", "moderatorOffline", /Spielleitung offline/],
  ["moderator", "Chat mit der Spielleitung", "off", /Chats mit der Spielleitung sind ausgeschaltet/],
  ["s2", "Ben", "off", /Chats zwischen Mitspielenden sind ausgeschaltet/],
  ["s2", "Ben", "night", /Chats zwischen Mitspielenden sind nachts geschlossen/],
  ["s2", "Ben", "notNeighbours", /wenn ihr nebeneinander sitzt/],
  ["s2", "Ben", "otherPage", /anderer Tab dieses Platzes nimmt teil/],
  ["s2", "Ben", "playerOffline", /Diese Person ist offline/],
  ["s2", "Ben", "noDirectConnection", /keine direkte Verbindung/],
])("the Chat with %s, the %s, with the lock %s says why nobody can write", (partner, name, lock, reason) => {
  currentLanguage.choose("de");
  // one that is turned off is listed only with a message
  const held = [{ id: "a", from: "s1", to: partner, text: "Hello" }];
  const own = [{ partner, messages: held, lock, unread: 0 }];
  const chats = { own, readAlong: [] };
  const context = contextOfChats({ chats, seats: [{ id: "s2", playerName: "Ben" }] });
  render(ChatPanel, { context });

  expect(screen.getByRole("heading", { name })).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Nachricht" })).toHaveAccessibleDescription(reason);
  expect(screen.getByRole("button", { name: "Senden" })).toBeDisabled();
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

test("what is typed is kept per Chat when another one is opened", async () => {
  const { user } = await screenOfTheModerator();
  await user.click(title("Anna"));
  await user.type(field("Anna"), "For Anna");
  await user.click(title("Ben"));
  expect(field("Ben")).toHaveValue("");
  await user.type(field("Ben"), "For Ben");

  await user.click(title("Anna"));

  expect(field("Anna")).toHaveValue("For Anna");
  expect(field("Ben")).toHaveValue("For Ben");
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

test("a Player begins a Chat from the menu at the Moderator's picture", async () => {
  const { user, moderator, annasSeat } = await screenOfAnna();
  await user.click(screen.getByRole("button", { name: "Moderator" }));
  const menu = within(screen.getByRole("region", { name: "Moderator" }));

  await user.click(menu.getByRole("button", { name: "Write" }));
  expect(field("Moderator Chat")).toHaveFocus();
  await user.keyboard("May the dead nominate?{Enter}");

  expect(isOpen("Moderator Chat")).toBe(true);
  expect(isOpen()).toBe(false);
  await vi.waitFor(() => expect(
    get(moderator.chats).own.find(({ partner }) => partner === annasSeat)!.messages,
  ).toMatchObject([{ text: "May the dead nominate?" }]));
});

test("a Player begins a Player Chat from the menu at the Seat of the other one, but not from the own one", async () => {
  const { user, ben, annasSeat } = await screenOfAnna();
  await user.click(screen.getByRole("button", { name: /^Anna/ }));
  expect(screen.queryByRole("button", { name: "Write" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Ben" }));

  await user.click(await screen.findByRole("button", { name: "Write" }));
  await vi.waitFor(() => expect(field("Ben")).not.toHaveAttribute("readonly"));
  expect(field("Ben")).toHaveFocus();
  await user.keyboard("Meet me at the harbour{Enter}");

  await vi.waitFor(() => expect(
    get(ben.chats).own.find(({ partner }) => partner === annasSeat)!.messages,
  ).toMatchObject([{ senderName: "Anna", text: "Meet me at the harbour" }]));
});

test("the Moderator's page names a Chat with a Player that is off as a Moderator Chat", () => {
  const held = [{ id: "a", from: "s2", to: theModerator, text: "Hello" }];
  const own = [{ partner: "s2", messages: held, lock: "off" as const, unread: 0 }];
  const chats = { own, readAlong: [] };
  const seats = [{ id: "s2", playerName: "Ben" }];
  const context = contextOfChats({ chats, seats, isModerator: true });
  render(ChatPanel, { context });

  expect(field("Ben")).toHaveAccessibleDescription("The Moderator Chats are turned off.");
});

test("a Player reads in the panel which rules hold, as the Moderator changes them", async () => {
  const { moderator } = await screenOfAnna();
  const panel = within(screen.getByRole("region", { name: "Chats" }));
  expect(panel.getByText("Public Chat: open by day only")).toBeVisible();
  expect(panel.getByText("Moderator Chat: always open")).toBeVisible();
  expect(panel.getByText("Player Chats: with everyone")).toBeVisible();
  expect(panel.getByText("Player Chats: open by day only")).toBeVisible();
  expect(panel.getByText("Player Chats: the table does not see who writes to whom")).toBeVisible();

  setChats(moderator, { public: "always", moderator: "none" });
  await vi.waitFor(() => expect(panel.getByText("Public Chat: always open")).toBeVisible());
  expect(panel.getByText("Moderator Chat: off")).toBeVisible();

  const { players } = get(moderator.game).chatSettings;
  setChats(moderator, { players: { ...players, between: "neighbours", open: "always" } });
  await vi.waitFor(
    () => expect(panel.getByText("Player Chats: only with Neighbours")).toBeVisible(),
  );
  expect(panel.getByText("Player Chats: always open")).toBeVisible();

  setChats(moderator, {
    players: { ...players, between: "neighbours", open: "always", noticedBy: "everyone" },
  });
  await vi.waitFor(
    () => expect(panel.getByText("Player Chats: everyone sees who writes to whom")).toBeVisible(),
  );

  setChats(moderator, { public: "none", players: { ...players, between: "nobody" } });
  await vi.waitFor(() => expect(panel.getByText("Public Chat: off")).toBeVisible());
  expect(screen.queryByRole("region", { name: "Public Chat" })).not.toBeInTheDocument();
  expect(panel.getByText("Player Chats: off")).toBeVisible();
  expect(panel.queryByText(/^Player Chats: (always )?open/)).not.toBeInTheDocument();
  expect(panel.queryByText(/who writes to whom$/)).not.toBeInTheDocument();
});

test("a Chat that is off and empty is not offered, and what was typed in it is there when it returns", async () => {
  const { user, moderator } = await screenOfAnna();
  const picture = screen.getByRole("button", { name: "Moderator" });
  await user.click(picture);
  await user.click(screen.getByRole("button", { name: "Write" }));
  await user.keyboard("May the dead");
  await user.click(picture);
  const menu = within(screen.getByRole("region", { name: "Moderator" }));
  expect(menu.getByRole("button", { name: "Write" })).toBeVisible();

  setChats(moderator, { moderator: "none" });
  await vi.waitFor(
    () => expect(menu.queryByRole("button", { name: "Write" })).not.toBeInTheDocument(),
  );
  expect(screen.queryByRole("region", { name: "Moderator Chat" })).not.toBeInTheDocument();

  setChats(moderator, { moderator: "always" });
  await vi.waitFor(() => expect(field("Moderator Chat")).toHaveValue("May the dead"));
  expect(menu.getByRole("button", { name: "Write" })).toBeVisible();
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
  await vi.waitFor(() => expect(messages("Ben").at(-1)).toBe("The Moderator reads along from here"));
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

test("in a Chat the Moderator reads along, one line names a Phase although both senders used the same id", () => {
  const day = { kind: "day", number: 1 } as const;
  const written = [
    { id: "a", from: "s1", to: "s2", senderName: "Anna", text: "Morning", phase: day },
    { id: "a", from: "s2", to: "s1", senderName: "Ben", text: "Noon", phase: day },
  ];
  const chats = { own: [], readAlong: [{ between: ["s1", "s2"] as const, messages: written }] };
  const context = contextOfChats({ chats, isModerator: true });
  render(ChatPanel, { context });

  const group = within(screen.getByRole("region", { name: "Chats you read along" }));
  const items = group.getAllByRole("listitem", { hidden: true });
  expect(items.map((item) => item.textContent.trim())).toEqual(["Day 1", "Anna Morning", "Ben Noon"]);
});
