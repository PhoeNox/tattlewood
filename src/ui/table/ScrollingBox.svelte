<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<!--
  Scrolls what is too high for the window, and shows below it what the page keeps in reach, in a
  strip that stays in sight meanwhile. It fills a dialog that has neither a padding nor a height.
-->
<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { keptInReach } from "./keptInReach";

  const { children, ...passedOn }: HTMLAttributes<HTMLDivElement> = $props();
  const kept = keptInReach();
</script>

<div {...passedOn}>
  {@render children?.()}
  {#if kept}
    <footer>{@render kept()}</footer>
  {/if}
</div>

<style>
  div {
    --strip-height: 56px;

    max-height: 92vh;
    border-radius: inherit;
    overflow: hidden auto;
    overflow-wrap: anywhere;
    scrollbar-width: thin;
  }

  div:has(> footer) {
    scroll-padding-bottom: var(--strip-height);
  }

  /* Also kept free while empty, so that nothing moves as something appears in it. */
  footer {
    position: sticky;
    bottom: 0;
    display: grid;
    place-content: center;
    height: var(--strip-height);
    background: var(--panel);
    text-align: center;
  }
</style>
