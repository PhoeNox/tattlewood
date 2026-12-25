<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snapshot } from "../../table/snapshot";
  import { currentLanguage } from "../currentLanguage.svelte";
  import SnapshotButton from "../table/SnapshotButton.svelte";
  import { playerSnapshotTexts as texts } from "./playerSnapshotTexts";

  const { snapshot }: { snapshot: Snapshot } = $props();
</script>

<div class="notice">
  <span>{texts.received[currentLanguage.value]}</span>
  <SnapshotButton {snapshot} />
</div>
