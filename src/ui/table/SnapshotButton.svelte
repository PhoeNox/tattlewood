<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snapshot } from "../../table/snapshot";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { onNewcomer } from "../talk/onNewcomer.svelte";
  import { pageSheets } from "./pageSheets.svelte";
  import { snapshotButtonTexts as texts } from "./snapshotButtonTexts";
  import SnapshotSheet from "./SnapshotSheet.svelte";

  const { snapshot }: { snapshot: Snapshot } = $props();
  const sheets = pageSheets();

  let isOpen = $state(false);
  let openButton = $state<HTMLButtonElement>();

  // the sheet would hide who hears this person now
  onNewcomer(() => (isOpen = false));

  $effect(() => {
    if (isOpen) return sheets.show(sheet);
  });

  /** Whatever beside the sheet has taken the focus meanwhile keeps it. */
  function close() {
    const focused = document.activeElement;
    isOpen = false;
    if (focused === document.body || focused?.closest("dialog")) focusOpener();
  }

  /** The button, or the tab of its drawer once that is closed. */
  function focusOpener() {
    const closedDrawer = openButton?.closest("[hidden]");
    const tab = document.querySelector<HTMLElement>(`[aria-controls="${closedDrawer?.id}"]`);
    (tab ?? openButton)?.focus();
  }
</script>

{#snippet sheet()}
  <SnapshotSheet {snapshot} onclose={close} />
{/snippet}

<button type="button" bind:this={openButton} onclick={() => (isOpen = true)}>
  {texts.open[currentLanguage.value]}
</button>
