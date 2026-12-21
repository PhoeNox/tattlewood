<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import LanguageSwitch from "./LanguageSwitch.svelte";

  /** Stands beside the language switch. */
  const { children }: { children?: Snippet } = $props();
</script>

<header>
  {@render children?.()}
  <LanguageSwitch />
</header>

<style>
  header {
    position: fixed;
    z-index: 1;
    top: 16px;
    right: 16px;
    display: flex;
    gap: 8px;
  }
</style>
