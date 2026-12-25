<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { ownSeatPanelTexts as texts } from "./ownSeatPanelTexts";

  interface Props {
    playerName: string;
    /** Until the Roles are shown. */
    isWaiting: boolean;
  }

  const { playerName, isWaiting }: Props = $props();
</script>

<section>
  <h2>{playerName}</h2>
  {#if isWaiting}
    <p class="soft">{texts.waitingAdvice[currentLanguage.value]}</p>
  {/if}
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    overflow-wrap: anywhere;
  }
</style>
