<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Game, Seat } from "../../table/game";
  import { todaysNominations } from "../../table/nomination";
  import { phaseThatCounts } from "../../table/stage";
  import { nominationsToday } from "../../table/voteStanding";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { seatNominationsTexts as texts } from "./seatNominationsTexts";

  interface Props {
    seat: Seat;
    game: Game;
    /** Begins a Nomination by this Seat, unless one is open. */
    onnominate: () => void;
  }

  const { seat, game, onnominate }: Props = $props();

  const language = $derived(currentLanguage.value);
  // whom they concern does not depend on the time
  const today = $derived(todaysNominations(game, Infinity));
  const counts = $derived(nominationsToday(today, seat.id));
  const limits = $derived(game.rulebook?.voting.nominationsPerDay);
  const isOpen = $derived(today.some(({ state }) => state !== "closed"));
</script>

{#if phaseThatCounts(game)?.kind === "day"}
  {#if !isOpen}
    <button type="button" onclick={onnominate}>
      {texts.nominate[language]}
      {#if limits}
        <span class="soft">{texts.today[language](counts.asNominator, limits.asNominator)}</span>
      {/if}
    </button>
  {:else if limits}
    <p class="soft">
      {texts.nominated[language]}
      {texts.today[language](counts.asNominator, limits.asNominator)}
    </p>
  {/if}
  {#if limits}
    <p class="soft">
      {texts.wasNominated[language]}
      {texts.today[language](counts.asNominee, limits.asNominee)}
    </p>
  {/if}
{/if}

<style>
  p,
  span {
    font-size: 15px;
  }

  span {
    margin-left: 6px;
  }
</style>
