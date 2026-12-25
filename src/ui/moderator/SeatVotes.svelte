<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { untrack } from "svelte";
  import { on } from "svelte/events";
  import type { Game, Seat } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { votesOf } from "../../table/nomination";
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
  const newestFirst = $derived(votesOf(game, seat.id).reverse());

  /** Once it is typed, also if the field is taken away before it loses the focus. */
  function changingWeight(field: HTMLInputElement, nomination: number) {
    const { id } = seat;
    let isTyping = false;

    function change() {
      isTyping = false;
      const weight = Number(field.value);
      if (field.value === "" || !Number.isInteger(weight) || weight < 0) return;
      onact({ type: "changeVote", nomination, seat: id, weight });
    }

    const endings = [on(field, "input", () => (isTyping = true)), on(field, "change", change)];
    return () => {
      endings.forEach((end) => end());
      if (isTyping) change();
    };
  }
</script>

{#if newestFirst.length > 0}
  <section aria-labelledby={headingId}>
    <h3 id={headingId}>{texts.title[language]}</h3>
    {#each newestFirst as vote (vote.nomination)}
      <fieldset>
        <legend>
          {texts.day[language](
            vote.day,
            nominationTexts.nominates[language](vote.nominatorName, vote.nomineeName),
          )}
        </legend>
        <label>
          <input
            type="checkbox"
            checked={vote.raised}
            onchange={(event) => onact({
              type: "changeVote", nomination: vote.nomination, seat: seat.id,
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
            {@attach (field: HTMLInputElement) =>
              untrack(() => changingWeight(field, vote.nomination))}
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
  }
</style>
