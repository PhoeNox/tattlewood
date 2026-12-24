<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snapshot } from "../../table/snapshot";
  import { currentLanguage } from "../currentLanguage.svelte";
  import SnapshotButton from "../table/SnapshotButton.svelte";
  import { playerSnapshotTexts as texts } from "./playerSnapshotTexts";

  const { snapshot }: { snapshot: Snapshot } = $props();
</script>

<section>
  <p>{texts.received[currentLanguage.value]}</p>
  <SnapshotButton {snapshot} class="main" />
</section>

<style>
  section {
    display: grid;
    justify-items: start;
    gap: 8px;
  }
</style>
