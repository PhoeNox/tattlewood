<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<!-- Something that lies over the page from the start, and a button that closes and opens it. -->
<script lang="ts">
  import { lyingOver, type LyingOver } from "./lyingOver";

  interface Props extends Pick<LyingOver, "staysAtClickBeside" | "leavesKeys"> {
    name: string;
    onclose?: LyingOver["close"];
  }

  const { name, onclose, ...exceptions }: Props = $props();

  let isOpen = $state(true);
  let opener: HTMLButtonElement;

  // svelte-ignore state_referenced_locally
  const overThePage = lyingOver({
    ...exceptions,
    toggledBy: () => opener,
    close: (by) => {
      isOpen = false;
      onclose?.(by);
    },
  });
</script>

<button type="button" bind:this={opener} onclick={() => (isOpen = !isOpen)}>Toggle {name}</button>
{#if isOpen}
  <section aria-label={name} {@attach overThePage}>
    <button type="button">In {name}</button>
  </section>
{/if}
