<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import { droppingDoubleClicks } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { lyingOver, type ClosedBy } from "../lyingOver";
  import { tableMenuTexts as texts } from "./tableMenuTexts";

  const { children }: { children: Snippet } = $props();
  const panelId = $props.id();

  let isOpen = $state(false);
  let openButton: HTMLButtonElement;
  let menu: HTMLDivElement;

  const overThePage = lyingOver({ close, leavesKeys: true });

  /** Whatever else has taken the focus with a click beside the menu keeps it. */
  function close(by: ClosedBy) {
    const focused = document.activeElement;
    isOpen = false;
    if (by === "newcomer") return;
    if (focused === document.body || menu.contains(focused)) openButton.focus();
  }
</script>

<div bind:this={menu} class="menu" {@attach isOpen && overThePage}>
  <button
    type="button"
    bind:this={openButton}
    aria-expanded={isOpen}
    aria-controls={panelId}
    aria-label={texts.menu[currentLanguage.value]}
    title={texts.menu[currentLanguage.value]}
    onclick={() => (isOpen = !isOpen)}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
  </button>
  <!-- Closed, it is only hidden, so that whatever was entered in it stays. -->
  <div id={panelId} class="panel" hidden={!isOpen} {@attach droppingDoubleClicks}>
    {@render children()}
  </div>
</div>

<style>
  .menu {
    position: relative;
  }

  button[aria-expanded] {
    display: grid;
    place-items: center;
    padding: 5px 10px;
  }

  button[aria-expanded="true"] {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--panel);
  }

  svg {
    width: 22px;
    fill: none;
    stroke: currentcolor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  .panel {
    position: absolute;
    z-index: 1;
    top: calc(100% + 8px);
    right: 0;
    gap: 18px;
    width: 340px;
    max-height: calc(100vh - 74px);
    padding: 18px;
    border: 1px solid var(--line);
    border-radius: 9px;
    background: var(--panel);
    box-shadow: var(--lying-over);
    overflow-y: auto;
    scrollbar-width: thin;
  }

  .panel:not([hidden]) {
    display: grid;
  }
</style>
