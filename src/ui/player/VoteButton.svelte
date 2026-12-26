<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";
  import type { VoteAttempt } from "../../table/nomination";
  import type { OwnVote } from "../../table/ownVote";
  import type { PlayerAction } from "../../table/playerAction";
  import { repeatable } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts as texts } from "../table/nominationTexts";

  interface Props extends HTMLButtonAttributes {
    vote: OwnVote;
    attempt: VoteAttempt;
    onact: (action: PlayerAction) => void;
  }

  const { vote, attempt, onact, ...passedOn }: Props = $props();
</script>

{#if vote === "canRaise" || vote === "canLower"}
  <button
    type="button"
    class:due={vote === "canRaise"}
    {...repeatable}
    {...passedOn}
    onclick={() => onact({ type: "raiseHand", raised: vote === "canRaise", attempt })}
  >
    {texts[vote === "canRaise" ? "raiseHand" : "lowerHand"][currentLanguage.value]}
  </button>
{:else}
  <p class={{ soft: vote === "cannotVote" }}>{texts[vote][currentLanguage.value]}</p>
{/if}

<style>
  button {
    justify-self: center;
  }

  :global(.low) button {
    padding-block: 2px;
  }
</style>
