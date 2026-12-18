<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Rulebook } from "../../content/rulebook";
  import { textIn } from "../../content/text";
  import type { Game } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import ConfirmedButton from "./ConfirmedButton.svelte";
  import { gameEndTexts as texts } from "./gameEndTexts";

  interface Props {
    game: Game;
    rulebook: Rulebook;
    onact: (action: ModeratorAction) => void;
  }

  const { game, rulebook, onact }: Props = $props();
  const titleId = $props.id();

  function chooseWinner(team: string) {
    onact({ type: "chooseWinner", team: team === "" ? undefined : team });
  }
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.title[currentLanguage.value]}</h2>
  <div class="field">
    <label for="{titleId}-winner">{texts.winner[currentLanguage.value]}</label>
    <select
      id="{titleId}-winner"
      value={game.winner ?? ""}
      onchange={(event) => chooseWinner(event.currentTarget.value)}
    >
      <option value="">{texts.noWinner[currentLanguage.value]}</option>
      {#each rulebook.teams as { id, name } (id)}
        <option value={id}>{textIn(name, currentLanguage.value)}</option>
      {/each}
    </select>
  </div>
  <p class="soft">{texts.winnerAdvice[currentLanguage.value]}</p>
  {#if game.everythingRevealed}
    <p>{texts.everythingRevealed[currentLanguage.value]}</p>
  {:else}
    <p class="soft">{texts.revealAdvice[currentLanguage.value]}</p>
    <button type="button" onclick={() => onact({ type: "revealEverything" })}>
      {texts.revealEverything[currentLanguage.value]}
    </button>
  {/if}
  <ConfirmedButton
    label={texts.newGame[currentLanguage.value]}
    question={texts.newGameQuestion[currentLanguage.value]}
    keep={texts.keepGame[currentLanguage.value]}
    confirm={texts.startAnew[currentLanguage.value]}
    onconfirm={() => onact({ type: "newGame" })}
  />
</section>

<style>
  section {
    display: grid;
    gap: 12px;
    overflow-wrap: anywhere;
  }

  section > button {
    justify-self: start;
  }

  .field {
    display: grid;
    gap: 2px;
  }

  label {
    color: var(--soft);
    font-size: 15px;
  }
</style>
