<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snapshot } from "../../table/snapshot";
  import type { RunningTalk } from "../../talk/talks";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { onNewcomer } from "../talk/onNewcomer.svelte";
  import { snapshotButtonTexts as texts } from "./snapshotButtonTexts";
  import SnapshotSheet from "./SnapshotSheet.svelte";

  interface Props {
    snapshot: Snapshot;
    class?: string;
    /** The Private Talk of whoever looks. */
    ownTalk?: RunningTalk;
  }

  const { snapshot, class: className, ownTalk }: Props = $props();

  let isOpen = $state(false);
  let openButton = $state<HTMLButtonElement>();

  // the sheet would hide who hears this person now
  onNewcomer(() => ownTalk, () => (isOpen = false));

  function close() {
    isOpen = false;
    openButton?.focus();
  }
</script>

<button type="button" class={className} bind:this={openButton} onclick={() => (isOpen = true)}>
  {texts.open[currentLanguage.value]}
</button>
{#if isOpen}
  <SnapshotSheet {snapshot} onclose={close} />
{/if}
