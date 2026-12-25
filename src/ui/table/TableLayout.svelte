<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    left: Snippet;
    table: Snippet;
    right: Snippet;
  }

  const { left, table, right }: Props = $props();
</script>

<div class="layout">
  {@render left()}
  <main>{@render table()}</main>
  {@render right()}
</div>

<style>
  .layout {
    display: grid;
    grid-template: minmax(0, 1fr) / auto minmax(0, 1fr) auto;
    height: 100%;
  }

  /* What covers the table stays below the controls at the top right and the notices beside them. */
  main {
    position: relative;
    isolation: isolate;
    display: grid;
    place-items: center;
    padding: 8px;
    container-type: size;
  }
</style>
