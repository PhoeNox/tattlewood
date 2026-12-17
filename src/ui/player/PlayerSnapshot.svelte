<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snapshot } from "../../table/snapshot";
  import { currentLanguage } from "../currentLanguage.svelte";
  import SnapshotSheet from "./SnapshotSheet.svelte";
  import { snapshotTexts as texts } from "./snapshotTexts";

  const { snapshot }: { snapshot: Snapshot } = $props();

  let isOpen = $state(false);
  let openButton = $state<HTMLButtonElement>();

  function close() {
    isOpen = false;
    openButton?.focus();
  }
</script>

<section>
  <p>{texts.received[currentLanguage.value]}</p>
  <button type="button" class="main" bind:this={openButton} onclick={() => (isOpen = true)}>
    {texts.open[currentLanguage.value]}
  </button>
</section>
{#if isOpen}
  <SnapshotSheet {snapshot} onclose={close} />
{/if}

<style>
  section {
    display: grid;
    gap: 8px;
  }

  button {
    justify-self: start;
  }
</style>
