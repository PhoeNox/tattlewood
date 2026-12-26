<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Game, Seat } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { lastVoteOf } from "../../table/nomination";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { seatLastVoteTexts as texts } from "./seatLastVoteTexts";

  interface Props {
    seat: Seat;
    game: Game;
    onact: (action: ModeratorAction) => void;
  }

  const { seat, game, onact }: Props = $props();
  const headingId = $props.id();

  const lastVote = $derived(lastVoteOf(game, seat));
</script>

{#if lastVote !== undefined}
  <section aria-labelledby={headingId}>
    <h3 id={headingId}>{texts.title[currentLanguage.value]}</h3>
    <div>
      {#each ["available", "spent"] as const as choice (choice)}
        <button
          type="button"
          class="choice"
          aria-pressed={lastVote === choice}
          onclick={() =>
            onact({ type: "changeLastVote", seat: seat.id, spent: choice === "spent" })}
        >
          {texts[choice][currentLanguage.value]}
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
    font-weight: 700;
  }
</style>
