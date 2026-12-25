// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import "@testing-library/jest-dom/vitest";
// The plugin svelteTesting would load this by absolute path, which fails
// when node_modules lies outside the root, as in a nested worktree.
import "@testing-library/svelte/vitest";

/** jsdom animates nothing, so its pages behave like those of a system set to less motion. */
window.matchMedia = (media) => Object.assign(new EventTarget(), {
  media,
  matches: media === "(prefers-reduced-motion: reduce)",
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
});

/** jsdom plays nothing; a browser that blocks the sound is a matter of single tests. */
HTMLMediaElement.prototype.play = () => Promise.resolve();

/** jsdom knows neither a modal dialog nor a popover, only their styles while they are closed. */
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
  this.querySelector<HTMLElement>("[autofocus]")?.focus();
};
HTMLElement.prototype.showPopover = function showPopover() {
  this.style.display = "block";
};

/** jsdom knows no `inert`, which a browser mirrors in the attribute. */
Object.defineProperty(HTMLElement.prototype, "inert", {
  get(this: HTMLElement) {
    return this.hasAttribute("inert");
  },
  set(this: HTMLElement, isInert: boolean) {
    this.toggleAttribute("inert", isInert);
  },
});

/** Wide enough for two open drawers, so that a test may use what is in both. */
window.innerWidth = 1920;

/** jsdom lays nothing out, so the table takes the size it would have in a window of 1280x720. */
Object.defineProperties(HTMLElement.prototype, {
  clientWidth: { value: 1196 },
  clientHeight: { value: 704 },
});
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
