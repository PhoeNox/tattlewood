<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { VoteAttempt } from "../../table/nomination";
  import type { OwnHand } from "../../table/ownHand";
  import type { PlayerAction } from "../../table/playerAction";
  import { droppingKeyRepeats, repeatable } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts as texts } from "../table/nominationTexts";

  interface Props {
    hand: OwnHand;
    attempt: VoteAttempt;
    onact: (action: PlayerAction) => void;
  }

  const { hand, attempt, onact }: Props = $props();
</script>

{#if hand === "canRaise" || hand === "canLower"}
  <button
    type="button"
    class:due={hand === "canRaise"}
    {...repeatable}
    onkeydown={droppingKeyRepeats}
    onclick={() => onact({ type: "raiseHand", raised: hand === "canRaise", attempt })}
  >
    {texts[hand === "canRaise" ? "raiseHand" : "lowerHand"][currentLanguage.value]}
  </button>
{:else}
  <p class={{ soft: hand === "cannotVote" }}>{texts[hand][currentLanguage.value]}</p>
{/if}

<style>
  button {
    justify-self: center;
  }

  @container (height < 290px) {
    button {
      padding-block: 2px;
    }
  }
</style>
