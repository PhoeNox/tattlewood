<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import { on } from "svelte/events";
  import { droppingKeyRepeats } from "../clickGuards";
  import { closingOnEscape } from "../closingOnEscape";
  import { holdingShortcuts } from "./shortcuts.svelte";
  import type { TipSide } from "./tipTrigger.svelte";

  interface Props {
    title: string;
    /** The anchor-name of the picture that opened it, which has the focus at that moment. */
    anchor: string;
    side: TipSide;
    /** Takes the focus if the picture is gone when the menu closes. */
    circle: HTMLElement | undefined;
    children: Snippet;
    /** Escape, a click beside it, or the focus going elsewhere; takes the menu away. */
    onclose: () => void;
  }

  const { title, anchor, side, circle, children, onclose }: Props = $props();
  const titleId = $props.id();

  let menu: HTMLElement;
  let picture: HTMLElement;

  const steps: Partial<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

  $effect(() => closingOnEscape(onclose));

  function controls(): HTMLElement[] {
    return [...menu.querySelectorAll<HTMLElement>("button, input, select")];
  }

  function open(element: HTMLElement) {
    picture = document.activeElement as HTMLElement;
    element.showPopover();
    const [first = element] = controls();
    first.focus();
    const endings = [
      on(element, "keydown", droppingKeyRepeats), on(element, "keydown", moveOnArrow),
    ];
    return () => {
      endings.forEach((end) => end());
      void tick().then(returnFocus);
    };
  }

  /** Whatever else has taken the focus keeps it. */
  function returnFocus() {
    if (document.activeElement !== document.body) return;
    if (picture.isConnected) picture.focus();
    else if (circle) focusForOnce(circle);
  }

  /** Otherwise it would take the focus at each click on a picture in a browser such as Safari. */
  function focusForOnce(element: HTMLElement) {
    element.tabIndex = -1;
    element.addEventListener("blur", () => element.removeAttribute("tabindex"), { once: true });
    element.focus();
  }

  /** The menu itself takes it, so that a stray Enter does not reach another button. */
  function keepingFocus(element: HTMLElement) {
    const changes = new MutationObserver(() => {
      if (document.activeElement === document.body) element.focus();
    });
    changes.observe(element, { childList: true, subtree: true });
    return () => changes.disconnect();
  }

  function isBeside(target: EventTarget | null): boolean {
    return ![menu, picture].some((element) => element.contains(target as Node));
  }

  /** In the capture phase, because a click may take away what was clicked. */
  function closeOnClickBeside({ target, detail }: MouseEvent) {
    // the menu may have moved away from under a double click
    if (detail <= 1 && isBeside(target)) onclose();
  }

  function closeOnFocusBeside({ target }: FocusEvent) {
    if (isBeside(target)) onclose();
  }

  /**
   * They never change a value on the way, so a list is opened with Space and a number is typed. In
   * an open list they belong to that.
   */
  function moveOnArrow(event: KeyboardEvent) {
    const step = steps[event.key];
    const isInOpenList = CSS.supports("selector(:open)")
      && menu.querySelector("select:open") !== null;
    if (step === undefined || event.altKey || isInOpenList) return;
    event.preventDefault();
    const all = controls();
    const current = all.indexOf(document.activeElement as HTMLElement);
    const from = current === -1 && step < 0 ? 0 : current;
    all[(from + step + all.length) % all.length]?.focus();
  }
</script>

<svelte:window onclickcapture={closeOnClickBeside} onfocusin={closeOnFocusBeside} />

<!-- A popover, because it has to lie over the drawers as well. -->
<div
  bind:this={menu}
  class="menu {side}"
  role="region"
  aria-labelledby={titleId}
  tabindex="-1"
  popover="manual"
  {...holdingShortcuts}
  style:position-anchor={anchor}
  {@attach open}
  {@attach keepingFocus}
>
  <h2 id={titleId}>{title}</h2>
  {@render children()}
</div>

<style>
  .menu {
    position: fixed;
    inset: auto;
    width: max-content;
    min-width: 206px;
    max-width: 300px;

    /* as high as there is room on its side of the picture */
    max-height: calc(100% - 14px);
    margin: 7px;
    padding: 5px;
    border: 1px solid var(--line);
    border-radius: 9px;
    background: var(--panel);
    box-shadow: 0 6px 24px #000a;
    color: var(--ink);
    overflow: hidden auto;
    overflow-wrap: anywhere;
    scrollbar-width: thin;
  }

  .menu:popover-open {
    display: grid;
    align-content: start;
  }

  .top {
    position-area: top;
  }

  .bottom {
    position-area: bottom;
  }

  .left {
    position-area: left;
  }

  .right {
    position-area: right;
  }

  h2 {
    padding: 5px 10px 7px;
    font-size: 20px;
  }

  .menu > :global(p) {
    padding: 4px 10px;
  }

  .menu > :global(section) {
    padding: 6px 10px;
  }

  .menu > :global(hr) {
    width: calc(100% - 12px);
    margin: 4px 6px;
    border: 0;
    border-top: 1px solid var(--line);
  }

  .menu > :global(button) {
    justify-self: stretch;
    padding: 6px 10px;
    border-color: transparent;
    background: none;
    text-align: left;
  }

  .menu > :global(button:hover) {
    background: var(--raised);
  }

  /* inside, because the edge of the menu would cut it off */
  .menu > :global(button:focus-visible) {
    outline-offset: -3px;
  }
</style>
