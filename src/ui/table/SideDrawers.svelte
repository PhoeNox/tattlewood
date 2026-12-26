<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script module lang="ts">
  import type { Snippet } from "svelte";
  import type { ShortcutId } from "./shortcuts.svelte";

  export interface Drawer {
    /** Which also has its key. */
    readonly id: Exclude<ShortcutId, "hand" | "microphone">;
    /** On its tab. */
    readonly title: string;
    readonly content: Snippet;
    /** A number at the tab, and what it says in words. */
    readonly badge?: { readonly count: number; readonly text: string };
    /** Whenever it changes, the drawer starts anew, scrolled to its top. */
    readonly renewedBy?: string;
  }
</script>

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { standingInForFocus } from "../focusReturn";
  import { drawerWidth, type DrawerSide, type OpenDrawers } from "./openDrawers.svelte";
  import { keepingSpace, pageShortcuts, tellingKey } from "./shortcuts.svelte";
  import { shortcutTexts } from "./shortcutTexts";

  interface Props {
    side: DrawerSide;
    drawers: readonly Drawer[];
    opened: OpenDrawers;
  }

  const { side, drawers, opened }: Props = $props();
  const sideId = $props.id();
  const shortcuts = pageShortcuts();
  const tabs: Partial<Record<Drawer["id"], HTMLButtonElement>> = $state({});

  $effect(() => shortcuts.offer(() => drawers.map(({ id, title }) => ({
    id,
    label: shortcutTexts.drawer[currentLanguage.value](title),
    button: () => tabs[id],
  }))));
</script>

<aside class={side}>
  <div class="tabs">
    {#each drawers as { id, title, badge } (id)}
      <button
        bind:this={tabs[id]}
        type="button"
        {...tellingKey(id, currentLanguage.value)}
        aria-expanded={opened[side] === id}
        aria-controls="{sideId}-{id}"
        onclick={() => opened.toggle(side, id)}
      >
        {title}
        {#if badge}
          <span class="badge" role="img" aria-label={badge.text}>{badge.count}</span>
        {/if}
      </button>
    {/each}
  </div>
  <!-- A closed one is only hidden, so that whatever was begun in it stays. -->
  {#each drawers as { id, content, renewedBy } (id)}
    <!-- A browser keeps how far a hidden element was scrolled, so only a new one is at its top. -->
    {#key renewedBy}
      <div
        id="{sideId}-{id}"
        class="drawer"
        {...keepingSpace}
        hidden={opened[side] !== id}
        style:width="{drawerWidth}px"
        {@attach standingInForFocus(() => tabs[id])}
      >
        {@render content()}
      </div>
    {/key}
  {/each}
</aside>

<style>
  aside {
    display: flex;
    min-height: 0;
  }

  .left {
    flex-direction: row-reverse;
  }

  .tabs {
    align-self: center;
    display: grid;
    gap: 6px;
    width: 34px;
  }

  .tabs button {
    position: relative;
    justify-self: start;
    padding: 12px 5px;
    background: var(--panel);
    font: 600 17px/1.2 var(--display);
    white-space: nowrap;
    writing-mode: vertical-rl;
  }

  .left .tabs button {
    border-left: 0;
    border-radius: 0 7px 7px 0;
  }

  .right .tabs button {
    justify-self: end;
    border-right: 0;
    border-radius: 7px 0 0 7px;
  }

  .tabs [aria-expanded="true"] {
    background: var(--ink);
    color: var(--panel);
  }

  .badge {
    position: absolute;
    top: -6px;
    right: -6px;
    min-width: 20px;
    padding: 0 5px;
    border: 1px solid var(--panel);
    border-radius: 999px;
    background: var(--ink);
    color: var(--panel);
    font: 700 13px/18px var(--text);
    text-align: center;
    writing-mode: horizontal-tb;
  }

  .drawer {
    align-content: start;
    gap: 28px;
    padding: 20px;
    background: var(--panel);
    overflow-y: auto;
    scrollbar-width: thin;
  }

  .drawer:not([hidden]) {
    display: grid;
  }

  .left .drawer {
    border-right: 1px solid var(--line);
  }

  .right .drawer {
    border-left: 1px solid var(--line);
  }
</style>
