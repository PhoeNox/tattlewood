// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { flushSync, type ComponentProps } from "svelte";
import { expect, test, vi } from "vitest";
import { nothingOfTalks, type OwnTalk } from "../talk/talksView";
import { areKeysHeld } from "./lyingOver";
import LyingOver from "./LyingOver.fixtures.svelte";
import { contextOfTalks } from "./talk/pageTalks.fixtures";

const talk: OwnTalk = { id: "t1", people: ["s1", "s2"], separatedFrom: [] };

/** One by one, in this order. */
function open(things: ComponentProps<typeof LyingOver>[], ownTalk?: OwnTalk) {
  let current = $state.raw(ownTalk);
  const talks = { ...nothingOfTalks, get ownTalk() { return current; } };
  const context = contextOfTalks({ talks });
  for (const props of things) render(LyingOver, { props, context });
  flushSync();
  const tellOfTalk = (changed: OwnTalk | undefined) => flushSync(() => (current = changed));
  return { user: userEvent.setup(), tellOfTalk };
}

function whatIsOpen(): (string | null)[] {
  return screen.queryAllByRole("region").map((thing) => thing.getAttribute("aria-label"));
}

test("one Escape closes one thing, the one opened last", async () => {
  const { user } = open([{ name: "sheet" }, { name: "menu" }]);

  await user.keyboard("{Escape}");
  expect(whatIsOpen()).toEqual(["sheet"]);

  await fireEvent.keyDown(document.body, { key: "Escape", repeat: true });
  await fireEvent.keyDown(document.body, { key: "Escape", isComposing: true });
  expect(whatIsOpen()).toEqual(["sheet"]);

  await user.keyboard("{Escape}");
  expect(whatIsOpen()).toEqual([]);
});

test("only a click that begins and ends beside it closes it", async () => {
  const { user } = open([{ name: "sheet", staysAtClickBeside: true }, { name: "menu" }]);
  const inMenu = screen.getByRole("button", { name: "In menu" });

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
  const { user } = open([{ name: "menu" }]);
  await user.click(screen.getByRole("button", { name: "In menu" }));

  await fireEvent.click(document.body, { detail: 0 });

  expect(whatIsOpen()).toEqual([]);
});

test("a click on the button that toggles it is left to that button, and what is closed is not closed again", async () => {
  const onclose = vi.fn();
  const { user, tellOfTalk } = open([{ name: "menu", onclose }]);

  await user.click(screen.getByRole("button", { name: "Toggle menu" }));
  tellOfTalk(talk);

  expect(whatIsOpen()).toEqual([]);
  expect(onclose).not.toHaveBeenCalled();
});

test.each<[string, OwnTalk | undefined, OwnTalk | undefined, object]>([
  ["someone joins the Private Talk", talk, { ...talk, people: ["s1", "s2", "s3"] }, ["newcomer"]],
  ["another Private Talk begins", talk, { ...talk, id: "t2" }, ["newcomer"]],
  ["the first Private Talk begins", undefined, talk, ["newcomer"]],
  ["someone leaves the Private Talk", talk, { ...talk, people: ["s1"] }, []],
  ["the Private Talk ends", talk, undefined, []],
])("what closes it when %s after it was opened", (_, before, after, closings) => {
  const onclose = vi.fn();
  const { tellOfTalk } = open([{ name: "menu", onclose }], before);
  expect(whatIsOpen()).toEqual(["menu"]);

  tellOfTalk(after);

  expect(onclose.mock.calls.flat()).toEqual(closings);
});

test("it holds the keys of the page while it is open, unless it leaves them", async () => {
  const { user } = open([{ name: "menu" }]);
  expect(areKeysHeld()).toBe(true);

  await user.keyboard("{Escape}");
  expect(areKeysHeld()).toBe(false);

  open([{ name: "other menu", leavesKeys: true }]);
  expect(areKeysHeld()).toBe(false);
});
