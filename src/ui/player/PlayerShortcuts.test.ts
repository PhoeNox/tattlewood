// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { islandPair, votingAllAtOnce } from "../../content/testing/islandContent";
import { fakeMesh } from "../../media/fakeMesh.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { applyPlayerAction, type PlayerAction } from "../../table/playerAction";
import { seenFrom } from "../../table/viewAt.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer, openerNamed, openTableMenu, openTabs } from "../table/drawers.fixtures";
import { renderPlayer } from "./playerScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

/** Anna nominates Ben. */
function nominatedGame(): Game {
  const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];
  const { rulebook, roleSet } = islandPair();
  const actions: ModeratorAction[] = [
    { type: "chooseGame", rulebook: votingAllAtOnce(rulebook), roleSet },
    { type: "showRoles" },
    { type: "nextPhase" },
    { type: "nominate", nominator: "s1", nominee: "s2" },
  ];
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random),
    { ...emptyGame, seats } as Game,
  );
}

/** The Vote of all at once takes hands. */
function votingGame(): Game {
  const nominated = nominatedGame();
  return applyModeratorAction(nominated, { type: "startVote", pace: 1000, start: 0 }, Math.random);
}

/** A keydown outside all controls, which is answered with whether the browser still acts on it. */
function press(key: string, repeat = false) {
  return fireEvent.keyDown(document.body, { key, repeat });
}

/** Anna's screen, whose hand moves as the Moderator would have it move. */
function screenOfAnna(before = votingGame()) {
  let game = before;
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
  return { acted, raised, mesh, rerender };
}

test("Space raises the own hand and lowers it again", async () => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();

  await user.keyboard(" ");
  expect(raised()).toEqual([true]);
  expect(screen.getByRole("button", { name: "Lower hand" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Raise hand" })).toBeDisabled();

  await user.keyboard(" ");
  expect(raised()).toEqual([true, false]);
});

test("before the Vote Space presses the button beside the microphone, with which Anna asks to speak, and a press as it starts is no vote", async () => {
  const user = userEvent.setup();
  const { acted, rerender } = screenOfAnna(nominatedGame());

  await user.keyboard(" ");
  await user.click(screen.getByRole("button", { name: "Lower hand" }));

  expect(acted).toEqual([
    { type: "wishToSpeak", raised: true }, { type: "wishToSpeak", raised: false },
  ]);
  expect(screen.getByRole("button", { name: "Raise hand" })).toBeEnabled();

  await rerender({ view: seenFrom(votingGame(), "s1", 0) });
  await user.keyboard(" ");
  expect(acted).toHaveLength(2);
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

test("Space does nothing beneath a dialog, nor while it stays held as that closes", async () => {
  const user = userEvent.setup();
  const { raised } = screenOfAnna();
  await user.click(screen.getByRole("button", { name: "Add a note for Ben" }));

  await press(" ");
  await user.keyboard("{Escape}");
  await press(" ", true);

  expect(raised()).toEqual([]);
});
