<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PlayerState } from "../../session/playerSession";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  const { state: playerState }: { state: PlayerState } = $props();

  const failures: readonly PlayerState[] = [
    "relaysUnreachable", "moderatorSilent", "directConnectionFailed",
  ];
  const hasFailed = $derived(failures.includes(playerState));
</script>

<div role="status">
  <p>{texts[playerState][currentLanguage.value]}</p>
  {#if hasFailed}
    <p class="soft">{texts.keepsTrying[currentLanguage.value]}</p>
  {/if}
</div>

<style>
  div {
    display: grid;
    gap: 10px;
  }
</style>
