<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Game } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { nextPhase } from "../../table/phase";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { phaseName } from "../table/phaseName";
  import { nightOrderTexts as texts } from "./nightOrderTexts";

  const { game, onact }: { game: Game; onact: (action: ModeratorAction) => void } = $props();

  const coming = $derived(nextPhase(game).phase);
</script>

{#if coming !== undefined}
  <button type="button" onclick={() => onact({ type: "nextPhase" })}>
    {texts.begin[currentLanguage.value](phaseName(coming, currentLanguage.value))}
  </button>
{/if}

<style>
  button {
    justify-self: start;
  }
</style>
