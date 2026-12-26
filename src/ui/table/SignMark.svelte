<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  /** As high as the text it stands in, and silent, because its meaning is told in words as well. */
  const { shows }: { shows: "hand" | "cross" } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">
  {#if shows === "hand"}
    <path d="M7 12V6.2M10.3 11V3.6M13.6 11V4M16.9 12V6.6M17 17l3.6-4.6" />
    <path class="palm" d="M5.8 11.5h12.3v3.9a6.1 6.1 0 0 1-12.3 0z" />
  {:else}
    <path d="M6 6l12 12M18 6L6 18" />
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 1em;
    height: 1em;
    stroke: currentcolor;
    stroke-width: 2.5;
    stroke-linecap: round;
  }

  .palm {
    fill: currentcolor;
    stroke: none;
  }
</style>
