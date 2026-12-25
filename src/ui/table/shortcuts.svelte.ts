// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { getContext, setContext, tick, untrack } from "svelte";
import type { Language } from "../../language";
import { shortcutTexts as texts } from "./shortcutTexts";

/**
 * The keys of the table, as `KeyboardEvent.key` names them, in the order the menu lists them. A
 * letter is the one the keyboard layout types, so that it is the one printed on the key that the
 * menu names. Those of one person never share a key.
 */
const keys = {
  hand: " ",
  microphone: "m",
  talks: "t",
  chats: "c",
  deal: "n",
  night: "n",
  roles: "r",
  notes: "n",
  history: "h",
} as const;

export type ShortcutId = keyof typeof keys;

export interface Shortcut {
  readonly id: ShortcutId;
  /** What the key does, as the menu tells it. */
  readonly label: string;
  /** Which the key presses; while there is none, the key does nothing here. */
  readonly button: () => HTMLButtonElement | undefined;
}

/** Marks what lies over the page and is no `<dialog>`: while it is there, no shortcut acts. */
export const holdingShortcuts = { "data-holds-shortcuts": "" };

/** Marks a drawer: while it can scroll what was clicked or has the focus in it, Space is its own. */
export const keepingSpace = { "data-keeps-space": "" };

const lyingOver = "dialog[open], [data-holds-shortcuts]";
const typedInto = "input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable]";
const pressedBySpace = "button, a[href], summary, input, [role=button]";
/** Besides the commands, which come with `ctrlKey`, `altKey` or `metaKey`. */
const keysBesideTheFocus = new Set(["Escape", "Shift", "CapsLock", "AltGraph"]);

export function keyName(id: ShortcutId, language: Language): string {
  return keys[id] === " " ? texts.space[language] : keys[id].toUpperCase();
}

/** As `aria-keyshortcuts` writes it. */
export function ariaKey(id: ShortcutId): string {
  return keys[id] === " " ? "Space" : keys[id].toUpperCase();
}

/** For a button that the key presses and that has no title of its own. */
export function tellingKey(id: ShortcutId, language: Language) {
  const name = keyName(id, language);
  return { "aria-keyshortcuts": ariaKey(id), title: texts.key[language](name) };
}

/**
 * The shortcuts of one page. What is offered here is what the menu lists and what a key presses, so
 * that the two cannot differ.
 */
export class PageShortcuts {
  #offers = $state.raw<readonly (() => readonly Shortcut[])[]>([]);
  readonly offered: readonly Shortcut[] = $derived.by(() => {
    const order = Object.keys(keys);
    const shortcuts = this.#offers.flatMap((offer) => offer());
    return shortcuts.sort((one, other) => order.indexOf(one.id) - order.indexOf(other.id));
  });

  /** Where the pointer went down last. */
  #pointedAt: Element | undefined;
  /**
   * Whether the pointer was used since the keyboard was, so that a focused button is only left over
   * from a click. A key that acts as a shortcut does not count, nor do those that `usesFocus`
   * leaves out.
   */
  #isPointing = false;

  /** For the pointerdown of the window, in the capture phase. */
  readonly notePointer = ({ target }: PointerEvent) => {
    this.#isPointing = true;
    this.#pointedAt = target as Element;
  };

  /** For an effect, which with the function returned takes the shortcuts away again. */
  offer(offer: () => readonly Shortcut[]): () => void {
    this.#offers = [...untrack(() => this.#offers), offer];
    return () => {
      this.#offers = this.#offers.filter((other) => other !== offer);
    };
  }

  /** For the keydown of the window. */
  readonly press = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    const shortcut = this.offered.find(({ id }) => keys[id] === key);
    const button = shortcut?.button();
    if (!button || isOutOfReach(button) || !this.#isForShortcut(event)) {
      if (usesFocus(event)) this.#isPointing = false;
      return;
    }
    event.preventDefault();
    if (event.repeat) return;
    // Otherwise a button left focused would be pressed as well, as the Space is released.
    if (key === " " && isOnButton(event)) (event.target as HTMLElement).blur();
    pressByKey(button);
  };

  /** Whether the key is neither typed, nor part of another command, nor for what has the focus. */
  #isForShortcut(event: KeyboardEvent): boolean {
    const { key, ctrlKey, altKey, metaKey, isComposing } = event;
    if (ctrlKey || altKey || metaKey || isComposing) return false;
    const focused = event.target as Element;
    const isTyped = focused.closest(typedInto) !== null;
    if (isTyped || isSomethingOverThePage()) return false;
    if (key !== " ") return true;
    // there the Player may want to scroll, and a raised hand is seen by everyone
    if (isInScrollingDrawer(focused) || isInScrollingDrawer(this.#pointedAt)) return false;
    return this.#isPointing || !isOnButton(event);
  }
}

/** Whether an open drawer holds the element and it, or a box around it in there, can scroll. */
function isInScrollingDrawer(element: Element | null | undefined): boolean {
  if (!element?.closest("[data-keeps-space]:not([hidden])")) return false;
  const { overflowY } = getComputedStyle(element);
  const scrolls = overflowY === "auto" || overflowY === "scroll";
  if (scrolls && element.scrollHeight > element.clientHeight) return true;
  return isInScrollingDrawer(element.parentElement);
}

function isSomethingOverThePage(): boolean {
  return document.querySelector(lyingOver) !== null;
}

/**
 * Whether the key says that the keyboard now uses the focus of the page. One pressed in a dialog or
 * a menu says nothing about the button that opened it, to which the focus returns, and neither does
 * the Escape that closes it.
 */
function usesFocus({ key, ctrlKey, altKey, metaKey }: KeyboardEvent): boolean {
  if (ctrlKey || altKey || metaKey || keysBesideTheFocus.has(key)) return false;
  return !isSomethingOverThePage();
}

function isOnButton(event: KeyboardEvent): boolean {
  return (event.target as Element).closest(pressedBySpace) !== null;
}

/** Hidden, or covered by what lies over it, so that no click reaches it either. */
function isOutOfReach(button: HTMLButtonElement): boolean {
  return button.closest("[hidden], [inert]") !== null;
}

/** As a click on it, which also takes the focus where what had it is gone with that click. */
function pressByKey(button: HTMLButtonElement) {
  const focused = document.activeElement;
  button.click();
  void tick().then(() => {
    if (focused?.closest("[hidden]")) button.focus();
  });
}

/** For tests, which provide without a page. */
export const pageShortcutsKey = Symbol("page shortcuts");

/** Once per page, for all components below it. */
export function providePageShortcuts(): PageShortcuts {
  const shortcuts = new PageShortcuts();
  return setContext(pageShortcutsKey, shortcuts);
}

export function pageShortcuts(): PageShortcuts {
  return getContext<PageShortcuts>(pageShortcutsKey);
}
