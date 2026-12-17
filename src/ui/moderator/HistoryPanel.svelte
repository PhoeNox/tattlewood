<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Game, SeatId } from "../../table/game";
  import { historyOf } from "../../table/history";
  import type { Vote } from "../../table/nomination";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts } from "../table/nominationTexts";
  import { phaseName } from "../table/phaseName";
  import { historyPanelTexts as texts } from "./historyPanelTexts";

  const { game }: { game: Game } = $props();

  const summaryId = $props.id();
  const language = $derived(currentLanguage.value);
  let isOpen = $state(false);
  const phases = $derived(isOpen ? historyOf(game) : []);

  function playerName(seat: SeatId): string {
    return game.seats.find((other) => other.id === seat)?.playerName ?? texts.deletedSeat[language];
  }

  function voters(votes: readonly Vote[]): string {
    if (votes.length === 0) return texts.nobody[language];
    const names = votes.map(({ seat, weight }) =>
      weight === 1 ? playerName(seat) : texts.weighted[language](playerName(seat), weight),
    );
    return names.join(", ");
  }
</script>

<details aria-labelledby={summaryId} bind:open={isOpen}>
  <summary id={summaryId}>{texts.history[language]}</summary>
  {#each phases as { phase, events }, index (index)}
    <h3>{phaseName(phase, language)}</h3>
    <ul>
      {#each events as event, eventIndex (eventIndex)}
        <li>
          {#if event.type === "nominated"}
            {nominationTexts.nominates[language](
              playerName(event.nominator),
              playerName(event.nominee),
            )}: {nominationTexts.votes[language](event.total)}
            <br />
            <span class="soft">{voters(event.votes)}</span>
          {:else}
            {texts[event.type][language](event.playerName)}
          {/if}
        </li>
      {/each}
    </ul>
  {/each}
</details>

<style>
  details {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  summary {
    font-family: var(--display);
    font-size: 1.5em;
    font-weight: 600;
    line-height: 1.1;
    cursor: pointer;
  }

  h3 {
    margin: 14px 0 4px;
    font-size: 17px;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding: 7px 0;
    border-top: 1px solid var(--line);
  }

  .soft {
    font-size: 15px;
  }
</style>
