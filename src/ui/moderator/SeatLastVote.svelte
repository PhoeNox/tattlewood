<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Game, Seat } from "../../table/game";
  import { deadHaveLastVote, isLastVoteSpent } from "../../table/lastVote";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { seatLastVoteTexts as texts } from "./seatLastVoteTexts";

  interface Props {
    seat: Seat;
    game: Game;
    onact: (action: ModeratorAction) => void;
  }

  const { seat, game, onact }: Props = $props();
  const headingId = $props.id();

  const isSpent = $derived(isLastVoteSpent(game, seat));
</script>

{#if deadHaveLastVote(game)}
  <section aria-labelledby={headingId}>
    <h3 id={headingId}>{texts.title[currentLanguage.value]}</h3>
    <div>
      {#each [false, true] as spent (spent)}
        <button
          type="button"
          aria-pressed={isSpent === spent}
          onclick={() => onact({ type: "changeLastVote", seat: seat.id, spent })}
        >
          {texts[spent ? "spent" : "available"][currentLanguage.value]}
        </button>
      {/each}
    </div>
    <p class="soft">{texts.public[currentLanguage.value]}</p>
  </section>
{/if}

<style>
  section {
    display: grid;
    gap: 8px;
  }

  div {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  [aria-pressed="true"] {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--ground);
    font-weight: 700;
  }
</style>
