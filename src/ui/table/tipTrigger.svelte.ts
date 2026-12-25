// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { on } from "svelte/events";

/** Where a tip stands beside its element, unless the window has no room there. */
export type TipSide = "top" | "bottom" | "left" | "right";

const hoverPause = 300;
/** Shorter than the browsers wait for a long press of their own, which would end this one. */
const longPress = 400;

/**
 * Says when the tip of an element is shown: while the mouse rests on it, while it has the keyboard
 * focus, and after a long press where there is no hover.
 */
export class TipTrigger {
  #isShown = $state(false);
  #pause: ReturnType<typeof setTimeout> | undefined;
  #hasPressedLong = false;

  get isShown(): boolean {
    return this.#isShown;
  }

  readonly hide = () => {
    clearTimeout(this.#pause);
    this.#isShown = false;
  };

  /**
   * For {@attach} on the element, which must be one that can have the focus, and only while there
   * is something to tell.
   */
  readonly attach = (element: HTMLElement): (() => void) => {
    const endings = [
      on(element, "pointerenter", ({ pointerType }) => {
        if (pointerType !== "touch") this.#showAfter(hoverPause);
      }),
      on(element, "pointerleave", ({ pointerType }) => {
        if (pointerType !== "touch") this.hide();
      }),
      on(element, "pointerdown", ({ pointerType }) => {
        this.#hasPressedLong = false;
        if (pointerType !== "touch") return;
        this.#showAfter(longPress, () => (this.#hasPressedLong = true));
      }),
      on(element, "pointerup", () => clearTimeout(this.#pause)),
      on(element, "pointercancel", () => clearTimeout(this.#pause)),
      on(element, "focus", () => {
        if (element.matches(":focus-visible")) this.#isShown = true;
      }),
      on(element, "blur", this.hide),
      on(element, "click", (event) => this.#endWithClick(event), { capture: true }),
    ];
    return () => {
      this.hide();
      endings.forEach((end) => end());
    };
  };

  #showAfter(pause: number, react?: () => void) {
    clearTimeout(this.#pause);
    this.#pause = setTimeout(() => {
      this.#isShown = true;
      react?.();
    }, pause);
  }

  /** The end of a long press is no click, though some browsers send one. */
  #endWithClick(event: MouseEvent) {
    const isFromKeyboard = event.detail === 0;
    if (this.#hasPressedLong && !isFromKeyboard) {
      this.#hasPressedLong = false;
      event.stopImmediatePropagation();
    } else {
      this.hide();
    }
  }
}
