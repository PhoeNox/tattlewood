<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snapshot } from "../../table/snapshot";
  import type { TalkId } from "../../talk/talks";
  import { currentLanguage } from "../currentLanguage.svelte";
  import SnapshotButton from "../table/SnapshotButton.svelte";
  import { playerSnapshotTexts as texts } from "./playerSnapshotTexts";

  const { snapshot, talkId }: { snapshot: Snapshot; talkId?: TalkId } = $props();
</script>

<section>
  <p>{texts.received[currentLanguage.value]}</p>
  <SnapshotButton {snapshot} {talkId} class="main" />
</section>

<style>
  section {
    display: grid;
    justify-items: start;
    gap: 8px;
  }
</style>
