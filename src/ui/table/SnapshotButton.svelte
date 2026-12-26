<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snapshot } from "../../table/snapshot";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { pageSheets } from "./pageSheets.svelte";
  import { snapshotButtonTexts as texts } from "./snapshotButtonTexts";
  import SnapshotSheet from "./SnapshotSheet.svelte";

  const { snapshot }: { snapshot: Snapshot } = $props();
  const sheets = pageSheets();

  let isOpen = $state(false);

  $effect(() => {
    if (isOpen) return sheets.show(sheet);
  });
</script>

{#snippet sheet()}
  <SnapshotSheet {snapshot} onclose={() => (isOpen = false)} />
{/snippet}

<button type="button" onclick={() => (isOpen = true)}>
  {texts.open[currentLanguage.value]}
</button>
