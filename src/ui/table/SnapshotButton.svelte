<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snapshot } from "../../table/snapshot";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { onNewcomer } from "../talk/onNewcomer.svelte";
  import { snapshotButtonTexts as texts } from "./snapshotButtonTexts";
  import SnapshotSheet from "./SnapshotSheet.svelte";

  const { snapshot }: { snapshot: Snapshot } = $props();

  let isOpen = $state(false);
  let openButton = $state<HTMLButtonElement>();

  // the sheet would hide who hears this person now
  onNewcomer(() => (isOpen = false));

  function close() {
    isOpen = false;
    openButton?.focus();
  }
</script>

<button type="button" bind:this={openButton} onclick={() => (isOpen = true)}>
  {texts.open[currentLanguage.value]}
</button>
{#if isOpen}
  <SnapshotSheet {snapshot} onclose={close} />
{/if}
