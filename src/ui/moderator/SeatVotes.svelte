<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { voteOf } from "../../table/changeVote";
  import type { Game, Seat, SeatId } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts } from "../table/nominationTexts";
  import { seatVotesTexts as texts } from "./seatVotesTexts";

  interface Props {
    seat: Seat;
    game: Game;
    onact: (action: ModeratorAction) => void;
  }

  const { seat, game, onact }: Props = $props();
  const headingId = $props.id();

  const language = $derived(currentLanguage.value);
  const newestFirst = $derived(
    (game.nominations ?? []).map((nomination, index) => ({ nomination, index })).reverse(),
  );

  function playerName(id: SeatId): string {
    return game.seats.find((other) => other.id === id)?.playerName ?? "";
  }

  function changeWeight(nomination: number, value: string) {
    const weight = Number(value);
    if (value === "" || !Number.isInteger(weight) || weight < 0) return;
    onact({ type: "changeVote", nomination, seat: seat.id, weight });
  }
</script>

{#if newestFirst.length > 0}
  <section aria-labelledby={headingId}>
    <h3 id={headingId}>{texts.title[language]}</h3>
    {#each newestFirst as { nomination, index } (index)}
      {@const vote = voteOf(nomination, seat.id)}
      <fieldset>
        <legend>
          {texts.day[language](
            nomination.day,
            nominationTexts.nominates[language](
              playerName(nomination.nominator),
              playerName(nomination.nominee),
            ),
          )}
        </legend>
        <label>
          <input
            type="checkbox"
            checked={vote.raised}
            onchange={(event) => onact({
              type: "changeVote", nomination: index, seat: seat.id,
              raised: event.currentTarget.checked,
            })}
          />
          {texts.raised[language]}
        </label>
        <label>
          {texts.weight[language]}
          <input
            type="number"
            min="0"
            step="1"
            value={vote.weight}
            onchange={(event) => changeWeight(index, event.currentTarget.value)}
          />
        </label>
      </fieldset>
    {/each}
  </section>
{/if}

<style>
  section {
    display: grid;
    gap: 8px;
  }

  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    align-items: center;
    margin: 0;
    padding: 6px 0 0;
    border: 0;
    border-top: 1px solid var(--line);
  }

  legend {
    padding: 0;
    font-size: 15px;
  }

  label {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  input[type="number"] {
    width: 4.5em;
    padding: 3px 6px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: var(--raised);
    color: inherit;
    font: inherit;
  }
</style>
