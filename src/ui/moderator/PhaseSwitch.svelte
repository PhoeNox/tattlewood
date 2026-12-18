<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Game } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { nextPhase } from "../../table/nextPhase";
  import { ignoringRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { phaseName } from "../table/phaseName";
  import { phaseSwitchTexts as texts } from "./phaseSwitchTexts";

  const { game, onact }: { game: Game; onact: (action: ModeratorAction) => void } = $props();

  const coming = $derived(nextPhase(game).phase);
  const switchPhase = ignoringRepeats(() => onact({ type: "nextPhase" }));
</script>

{#if coming !== undefined}
  <button type="button" onclick={switchPhase}>
    {texts.begin[currentLanguage.value](phaseName(coming, currentLanguage.value))}
  </button>
{/if}

<style>
  button {
    justify-self: start;
  }
</style>
