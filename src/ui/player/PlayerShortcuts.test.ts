// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { islandPair, votingAllAtOnce } from "../../content/testing/islandContent";
import { fakeMesh } from "../../media/fakeMesh.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { applyPlayerAction, type PlayerAction } from "../../table/playerAction";
import { seenFrom } from "../../table/viewAt.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer, openerNamed, openTableMenu, openTabs } from "../table/drawers.fixtures";
import { pictureOf } from "../table/seatMenu.fixtures";
import { renderPlayer } from "./playerScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

/** Anna nominates Ben, and the Vote of all at once takes hands. */
function votingGame(): Game {
  const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];
  const { rulebook, roleSet } = islandPair();
  const actions: ModeratorAction[] = [
    { type: "chooseGame", rulebook: votingAllAtOnce(rulebook), roleSet },
    { type: "showRoles" },
    { type: "nextPhase" },
    { type: "nominate", nominator: "s1", nominee: "s2" },
    { type: "startVote", pace: 1000, start: 0 },
  ];
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random),
    { ...emptyGame, seats } as Game,
  );
}

function withoutNomination(): Game {
  return applyModeratorAction(votingGame(), { type: "cancelNomination" }, Math.random);
}

/** A keydown outside all controls, which is answered with whether the browser still acts on it. */
function press(key: string, repeat = false) {
  return fireEvent.keyDown(document.body, { key, repeat });
}

/** Anna's screen, whose hand moves as the Moderator would have it move. */
function screenOfAnna(start = votingGame()) {
  let game = start;
  const acted: PlayerAction[] = [];
  const onact = (action: PlayerAction) => {
    acted.push(action);
    game = applyPlayerAction(game, "s1", action, 0);
    void rerender({ view: seenFrom(game, "s1", 0) });
  };
  const view = seenFrom(game, "s1", 0);
  const mesh = fakeMesh();
  const { rerender } = renderPlayer({ view, mesh, onact });
  const raised = () => acted.map((action) => action.type === "raiseHand" && action.raised);
  return { raised, mesh, rerender };
}

test("Space raises the own hand and lowers it again", async () => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();

  await user.keyboard(" ");
  expect(raised()).toEqual([true]);
  expect(screen.getByRole("button", { name: "Lower hand" })).toBeVisible();

  await user.keyboard(" ");
  expect(raised()).toEqual([true, false]);
});

test("a held Space counts once", async () => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();

  await user.keyboard("[Space>4/]");

  expect(raised()).toEqual([true]);
});

test("Space on the hand button, which keeps the focus after a click, presses it once", async () => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await user.click(screen.getByRole("button", { name: "Raise hand" }));

  await user.keyboard("[Space>4/]");

  expect(raised()).toEqual([true, false]);
});

test("Space does not scroll as it raises the hand, and is left alone without a Vote", async () => {
  const { rerender } = screenOfAnna();

  expect(await press(" ")).toBe(false);
  await rerender({ view: seenFrom(withoutNomination(), "s1", 0) });
  expect(await press(" ")).toBe(true);
});

test.each([
  ["a button", () => screen.getByRole("button", { name: "Chats" })],
  ["a line that unfolds", () => screen.getByText("Keyboard shortcuts").closest("summary")!],
])("Space leaves the hand alone while %s has the focus", async (_, focused) => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await openTableMenu();
  focused().focus();

  await user.keyboard(" ");

  expect(raised()).toEqual([]);
});

test.each([
  ["the microphone", () => screen.getByRole("button", { name: "Turn microphone on" })],
  ["a tab", () => screen.getByRole("button", { name: "Chats" })],
  ["a line that unfolds", () => screen.getByText("Keyboard shortcuts").closest("summary")!],
])("Space moves the hand, and presses nothing, after a click left the focus on %s", async (_, at) => {
  const user = userEvent.setup();
  const { raised, mesh } = screenOfAnna();
  await openTableMenu();
  const clicked = at();
  let presses = 0;
  clicked.addEventListener("click", () => (presses += 1));
  await user.click(clicked);

  await user.keyboard("[Space>4/]");

  expect(raised()).toEqual([true]);
  expect(presses).toBe(1);
  expect(clicked).not.toHaveFocus();
  expect(mesh.turnMicrophone.mock.calls.length).toBeLessThan(2);
});

const notePlus = () => screen.getByRole("button", { name: "Add a note for Ben" });

test.each([
  ["a dialog", notePlus, "{Escape}"],
  ["a dialog with a note typed in it", notePlus, "Owes{Escape}"],
  ["the menu at a Seat", () => pictureOf("Ben"), "{ArrowDown}{Escape}"],
])("Space moves the hand after %s, opened by a click, is closed with Escape", async (_, opener, keys) => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await user.click(opener());
  screen.queryByRole("textbox", { name: "New note" })?.focus();
  await user.keyboard(keys);
  await vi.waitFor(() => expect(opener()).toHaveFocus());

  await user.keyboard(" ");

  expect(raised()).toEqual([true]);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a key that is a shortcut leaves the focus as the click has put it", async () => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await user.click(screen.getByRole("button", { name: "Chats" }));

  await user.keyboard("r ");

  expect(raised()).toEqual([true]);
  expect(openTabs()).toEqual(["Chats", "Roles"]);
});

test("a button that the keyboard has been used on since the click keeps Space", async () => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await user.click(screen.getByRole("button", { name: "Talks" }));

  await user.tab();
  await user.keyboard(" ");

  expect(raised()).toEqual([]);
  expect(openTabs()).toEqual(["Chats"]);
});

/** jsdom lays nothing out and applies no style of a component. */
function letScroll(box: HTMLElement, contentHeight = 2000) {
  box.style.overflowY = "auto";
  Object.defineProperty(box, "scrollHeight", { value: contentHeight });
}

function drawerOf(title: string): HTMLElement {
  const id = openerNamed(new RegExp(`^${title}`)).getAttribute("aria-controls")!;
  return document.getElementById(id)!;
}

const headingIn = (drawer: HTMLElement) =>
  within(drawer).getByRole("heading", { name: "All Roles" });

test.each([
  ["clicked last", (drawer: HTMLElement) => drawer, (drawer: HTMLElement) =>
    userEvent.click(headingIn(drawer))],
  ["focused", (drawer: HTMLElement) => drawer, (drawer: HTMLElement) => {
    drawer.tabIndex = -1;
    drawer.focus();
    return Promise.resolve();
  }],
  [
    "clicked last, and only a box within it scrolls",
    (drawer: HTMLElement) => within(drawer).getByRole("region", { name: "All Roles" }),
    (drawer: HTMLElement) => userEvent.click(headingIn(drawer)),
  ],
])("Space is left to the page while a drawer that can scroll is %s", async (_, scroller, enter) => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await openDrawer("Roles");
  letScroll(scroller(drawerOf("Roles")));

  await enter(drawerOf("Roles"));
  const isLeftToPage = await fireEvent.keyDown(document.activeElement!, { key: " " });

  expect(isLeftToPage).toBe(true);
  expect(raised()).toEqual([]);

  await user.click(screen.getByText("Anna nominates Ben"));
  await user.keyboard(" ");
  expect(raised()).toEqual([true]);
});

test("Space moves the hand after a click in a drawer whose content is no higher than itself", async () => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await openDrawer("Roles");
  letScroll(drawerOf("Roles"), drawerOf("Roles").clientHeight);
  await user.click(headingIn(drawerOf("Roles")));

  await user.keyboard(" ");

  expect(raised()).toEqual([true]);
});

test("a drawer that is closed again no longer keeps Space", async () => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await openDrawer("Roles");
  letScroll(drawerOf("Roles"));
  await user.click(headingIn(drawerOf("Roles")));

  await user.keyboard("r ");

  expect(raised()).toEqual([true]);
});

test.each([
  ["the middle", ".middle", () => screen.getByText("Anna nominates Ben")],
  ["the menu", ".menu > .panel", () => screen.getByText("Keyboard shortcuts").closest("ul, div")!],
  ["the row of notices and controls", "header > .notices", () =>
    screen.getByRole("button", { name: "Turn microphone on" })],
])("Space moves the hand after a click in %s, even where that can scroll", async (_, box, at) => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await openTableMenu();
  letScroll(document.querySelector<HTMLElement>(box)!);
  await user.click(at());

  await user.keyboard(" ");

  expect(raised()).toEqual([true]);
});

test("M leaves a microphone alone whose button is disabled", async () => {
  const mesh = fakeMesh({ takesPart: false });
  renderPlayer({ view: seenFrom(votingGame(), "s1", 0), mesh });

  await fireEvent.keyDown(document.body, { key: "m" });

  expect(mesh.turnMicrophone).not.toHaveBeenCalled();
});

test("nothing is pressed while something is typed", async () => {
  const user = userEvent.setup();
  const { raised, mesh } = screenOfAnna();
  await openDrawer("Chats");
  const message = screen.getByRole("textbox", { name: "Message" });

  await user.type(message, "c m r n t");

  expect(message).toHaveValue("c m r n t");
  expect(openTabs()).toEqual(["Chats"]);
  expect(mesh.turnMicrophone).not.toHaveBeenCalled();
  expect(raised()).toEqual([]);
});

test.each([
  ["Ctrl", { ctrlKey: true }],
  ["Alt", { altKey: true }],
  ["Meta", { metaKey: true }],
  ["an input method at work", { isComposing: true }],
])("nothing is pressed with %s", async (_, modifier) => {
  const { raised, mesh } = screenOfAnna();

  for (const key of [" ", "m", "n"]) await fireEvent.keyDown(document.body, { key, ...modifier });

  expect(openTabs()).toEqual([]);
  expect(mesh.turnMicrophone).not.toHaveBeenCalled();
  expect(raised()).toEqual([]);
});

test.each([
  ["a dialog", () => screen.getByRole("button", { name: "Add a note for Ben" })],
  ["the menu at a Seat", () => pictureOf("Ben")],
])("nothing is pressed while %s is open, and keys act again afterwards", async (_, opener) => {
  const user = userEvent.setup();
  const { raised, mesh } = screenOfAnna();
  await user.click(opener());

  for (const key of [" ", "m", "n"]) await press(key);
  expect(openTabs()).not.toContain("Notes");
  expect(mesh.turnMicrophone).not.toHaveBeenCalled();
  expect(raised()).toEqual([]);

  // Space stays held while what was open closes
  await user.keyboard("{Escape}");
  await press(" ", true);
  expect(raised()).toEqual([]);

  await press("n");
  expect(openTabs()).toContain("Notes");
});

test("a key held while the hand gets unlocked does not count", async () => {
  const { raised, rerender } = screenOfAnna(withoutNomination());
  await press(" ");

  await rerender({ view: seenFrom(votingGame(), "s1", 0) });
  await press(" ", true);

  expect(raised()).toEqual([]);
});

test.each([
  [
    "en", "Keyboard shortcuts",
    [
      "Space Raise or lower your hand",
      "M Turn microphone on or off",
      "T Open or close Talks",
      "C Open or close Chats",
      "R Open or close Roles",
      "N Open or close Notes",
    ],
  ],
  [
    "de", "Tastenkürzel",
    [
      "Leertaste Hand heben oder senken",
      "M Mikrofon ein- oder ausschalten",
      "T Gespräche öffnen oder schließen",
      "C Chats öffnen oder schließen",
      "R Rollen öffnen oder schließen",
      "N Notizen öffnen oder schließen",
    ],
  ],
] as const)("in the language %s the menu lists the keys of a Player", async (language, heading, keys) => {
  currentLanguage.choose(language);
  screenOfAnna(withoutNomination());
  await openTableMenu();

  const list = screen.getByText(heading).closest("details")!;

  const rows = within(list).getAllByRole("listitem");
  expect(rows.map((row) => row.textContent?.replace(/\s+/g, " ").trim())).toEqual(keys);
});
