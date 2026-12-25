<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";

  /** Lies over a Camera frame, which keeps its own name and what it tells. */
  const attributes: HTMLButtonAttributes = $props();
</script>

<button type="button" {...attributes}></button>

<style>
  button {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 2px solid transparent;
    border-radius: 6px;
    background: none;
  }

  button:hover {
    border-color: var(--ink);
  }

  button[aria-expanded="true"] {
    border-color: var(--selection);
    box-shadow: 0 0 0 4px var(--selection);
  }
</style>
