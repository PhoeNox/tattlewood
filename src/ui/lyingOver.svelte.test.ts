// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { flushSync, tick, type ComponentProps } from "svelte";
import { expect, test, vi } from "vitest";
import { nothingOfTalks, type OwnTalk } from "../talk/talksView";
import { isFocusLost } from "./focusReturn";
import { areKeysHeld } from "./lyingOver";
import LyingOver from "./LyingOver.fixtures.svelte";
import { contextOfTalks } from "./talk/pageTalks.fixtures";

const talk: OwnTalk = { id: "t1", people: ["s1", "s2"], separatedFrom: [] };

/** One by one, in this order, each by the click on a button of its own. */
async function open(things: ComponentProps<typeof LyingOver>[], ownTalk?: OwnTalk) {
  let current = $state.raw(ownTalk);
  const talks = { ...nothingOfTalks, get ownTalk() { return current; } };
  const context = contextOfTalks({ talks });
  const user = userEvent.setup();
  for (const props of things) {
    render(LyingOver, { props, context });
    await user.click(button(`Toggle ${props.name}`));
  }
  const tellOfTalk = (changed: OwnTalk) => flushSync(() => (current = changed));
  return { user, tellOfTalk };
}

function button(name: string): HTMLElement {
  return screen.getByRole("button", { name });
}

function whatIsOpen(): (string | null)[] {
  return screen.queryAllByRole("region").map((thing) => thing.getAttribute("aria-label"));
}

test("one Escape closes one thing, the one opened last", async () => {
  const { user } = await open([{ name: "sheet", staysAtClickBeside: true }, { name: "menu" }]);

  await user.keyboard("{Escape}");
  expect(whatIsOpen()).toEqual(["sheet"]);

  await fireEvent.keyDown(document.body, { key: "Escape", repeat: true });
  await fireEvent.keyDown(document.body, { key: "Escape", isComposing: true });
  expect(whatIsOpen()).toEqual(["sheet"]);

  await user.keyboard("{Escape}");
  expect(whatIsOpen()).toEqual([]);
});

test("only a click that begins and ends beside it closes it", async () => {
  const { user } = await open([{ name: "sheet", staysAtClickBeside: true }, { name: "menu" }]);
  const inMenu = button("In menu");

  await user.click(inMenu);
  // as to select text; the browser then reports a click on what holds both
  await user.pointer([
    { keys: "[MouseLeft>]", target: inMenu },
    { keys: "[/MouseLeft]", target: document.body },
  ]);
  await fireEvent.pointerDown(document.body);
  await fireEvent.click(document.body, { detail: 2 });
  expect(whatIsOpen()).toEqual(["sheet", "menu"]);

  await user.click(document.body);
  expect(whatIsOpen()).toEqual(["sheet"]);
});

test("a click by key beside it closes it, wherever the pointer was last", async () => {
  const { user } = await open([{ name: "menu" }]);
  await user.click(button("In menu"));

  await fireEvent.click(document.body, { detail: 0 });

  expect(whatIsOpen()).toEqual([]);
});

test("a click on the button that opened it is left to that button, and what is closed is not closed again", async () => {
  const onclose = vi.fn();
  const { user, tellOfTalk } = await open([{ name: "menu", onclose }]);

  await user.click(button("Toggle menu"));
  tellOfTalk(talk);

  expect(whatIsOpen()).toEqual([]);
  expect(onclose).not.toHaveBeenCalled();
});

test("it holds the keys of the page while it is open, unless it leaves them", async () => {
  const { user } = await open([{ name: "menu" }]);
  expect(areKeysHeld()).toBe(true);

  await user.keyboard("{Escape}");
  expect(areKeysHeld()).toBe(false);

  await open([{ name: "other menu", leavesKeys: true }]);
  expect(areKeysHeld()).toBe(false);
});

test("only what closes at a focus beside it does so, except on the button that opened it", async () => {
  await open([
    { name: "sheet", staysAtClickBeside: true }, { name: "menu", closesAtFocusBeside: true },
  ]);

  button("Toggle menu").focus();
  await tick();
  expect(whatIsOpen()).toEqual(["sheet", "menu"]);

  button("Beside menu").focus();
  await tick();
  expect(whatIsOpen()).toEqual(["sheet"]);
});

test.each([
  { gone: [], returnsTo: () => button("Toggle menu") },
  { gone: ["Toggle menu"], returnsTo: () => button("Beside menu") },
  {
    gone: ["Toggle menu", "Beside menu"],
    returnsTo: () => screen.getByRole("group", { name: "Around menu" }),
  },
])("closed without $gone, it gives the focus to what is left nearest", async (
  { gone, returnsTo },
) => {
  const { user } = await open([{ name: "menu" }]);
  button("In menu").focus();
  gone.forEach((name) => (button(name).hidden = true));

  await user.keyboard("{Escape}");

  expect(returnsTo()).toHaveFocus();
  // for once, because Safari would focus it at each click on a button in it
  returnsTo().blur();
  expect(returnsTo()).not.toHaveAttribute("tabindex");
});

test("closed by its user, it leaves the focus to what has taken it meanwhile", async () => {
  const { user } = await open([{ name: "sheet", staysAtClickBeside: true }]);
  button("Beside sheet").focus();

  await user.keyboard("{Escape}");

  expect(whatIsOpen()).toEqual([]);
  expect(button("Beside sheet")).toHaveFocus();
});

test("a newcomer closes it, and it leaves the focus to the Private Talk", async () => {
  const { tellOfTalk } = await open([{ name: "menu" }], talk);
  button("In menu").focus();
  tellOfTalk({ ...talk, people: ["s1"] });
  expect(whatIsOpen()).toEqual(["menu"]);

  tellOfTalk(talk);
  await tick();

  expect(whatIsOpen()).toEqual([]);
  expect(document.body).toHaveFocus();
});

test("what only holds the focus for a time opens nothing and gives way to a Private Talk", async () => {
  const { user } = await open([{ name: "sheet" }]);
  const opener = button("Toggle sheet");
  const standIn = button("Beside sheet");
  [opener, standIn].forEach((gone) => (gone.hidden = true));
  await user.keyboard("{Escape}");
  const around = screen.getByRole("group", { name: "Around sheet" });
  expect(around).toHaveFocus();
  expect(isFocusLost()).toBe(true);

  // by code, which leaves the focus where it is
  opener.click();
  await tick();
  expect(whatIsOpen()).toEqual(["sheet"]);
  around.click();
  await tick();

  expect(whatIsOpen()).toEqual([]);
});
