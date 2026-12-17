<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PlayerAction } from "../../table/playerAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts as texts } from "../table/nominationTexts";

  interface Props {
    raised: boolean;
    canVote: boolean;
    onact: (action: PlayerAction) => void;
  }

  const { raised, canVote, onact }: Props = $props();
</script>

{#if canVote}
  <button
    type="button"
    class="main"
    onclick={() => onact({ type: "raiseHand", raised: !raised })}
  >
    {texts[raised ? "lowerHand" : "raiseHand"][currentLanguage.value]}
  </button>
{:else}
  <p class="soft">{texts.cannotVote[currentLanguage.value]}</p>
{/if}

<style>
  button {
    justify-self: center;
  }
</style>
