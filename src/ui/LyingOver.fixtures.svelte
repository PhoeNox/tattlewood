<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<!-- A button that opens and closes something over the page, and what stands in for that button. -->
<script lang="ts">
  import { standingInForFocus } from "./focusReturn";
  import { lyingOver, type LyingOver } from "./lyingOver";

  interface Props extends Omit<LyingOver, "close"> {
    name: string;
    onclose?: () => void;
  }

  const { name, onclose, ...exceptions }: Props = $props();

  let isOpen = $state(false);
  let standIn: HTMLButtonElement;

  // svelte-ignore state_referenced_locally
  const overThePage = lyingOver({
    ...exceptions,
    close: () => {
      isOpen = false;
      onclose?.();
    },
  });
</script>

<div role="group" aria-label="Around {name}" {@attach standingInForFocus()}>
  <span {@attach standingInForFocus(() => standIn)}>
    <button type="button" onclick={() => (isOpen = !isOpen)}>Toggle {name}</button>
  </span>
  <button type="button" bind:this={standIn}>Beside {name}</button>
  {#if isOpen}
    <section aria-label={name} {@attach overThePage}>
      <button type="button">In {name}</button>
    </section>
  {/if}
</div>
