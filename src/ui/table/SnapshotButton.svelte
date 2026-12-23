<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snapshot } from "../../table/snapshot";
  import type { TalkId } from "../../talk/talks";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { snapshotButtonTexts as texts } from "./snapshotButtonTexts";
  import SnapshotSheet from "./SnapshotSheet.svelte";

  interface Props {
    snapshot: Snapshot;
    class?: string;
    /** The Private Talk of whoever looks. */
    talkId?: TalkId;
  }

  const { snapshot, class: className, talkId }: Props = $props();

  let isOpen = $state(false);
  let openButton = $state<HTMLButtonElement>();

  /** Changes only with the talk itself, not with whatever else is told about talks. */
  const joinedTalkId = $derived(talkId);

  /** The sheet would hide a talk that begins while it is open. */
  $effect(() => {
    if (joinedTalkId !== undefined) isOpen = false;
  });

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
