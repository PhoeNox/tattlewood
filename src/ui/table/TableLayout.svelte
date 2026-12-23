<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    left: Snippet;
    table: Snippet;
    right?: Snippet;
  }

  const { left, table, right }: Props = $props();
</script>

<div class="layout">
  <aside class="left">{@render left()}</aside>
  <main>{@render table()}</main>
  <aside class="right">{@render right?.()}</aside>
</div>

<style>
  .layout {
    display: grid;
    grid-template-columns: clamp(270px, 20vw, 340px) 1fr clamp(290px, 20vw, 360px);
    height: 100vh;
  }

  aside {
    display: grid;
    align-content: start;
    gap: 28px;
    min-height: 0;
    padding: 20px;
    background: var(--panel);
    overflow-y: auto;
    scrollbar-width: thin;
  }

  /* leaves room for the language switch */
  .right {
    padding-top: 64px;
  }

  /* and for the offer below it to turn on the sound */
  :global(body:has(.blocked-sound)) .right {
    padding-top: 108px;
  }

  /* What covers the table stays below the top bar. */
  main {
    position: relative;
    isolation: isolate;
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 0;
    padding: 8px;
    container-type: size;
  }
</style>
