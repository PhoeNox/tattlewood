<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import { currentLanguage } from "../currentLanguage.svelte";
  import GameChoice from "../gameChoice/GameChoice.svelte";
  import { chooseGameScreenTexts as texts } from "./chooseGameScreenTexts";

  type Pair = { rulebook: Rulebook; roleSet: RoleSet };

  interface Props {
    /** Whether a game was chosen before, which choosing another one clears. */
    clearsGame: boolean;
    onchoose: (pair: Pair) => void;
    onback: () => void;
  }

  const { clearsGame, onchoose, onback }: Props = $props();

  let pair = $state.raw<Pair>();

  function keep(chosen: Pair | undefined) {
    pair = chosen;
  }
</script>

<button type="button" class="back" onclick={onback}>
  {texts.backToTable[currentLanguage.value]}
</button>
<GameChoice onchoice={keep} />
<div class="play">
  <p class="soft">{texts.copyAdvice[currentLanguage.value]}</p>
  {#if clearsGame}
    <p>{texts.clearsGame[currentLanguage.value]}</p>
  {/if}
  <button
    type="button"
    class="main"
    disabled={pair === undefined}
    onclick={() => pair && onchoose(pair)}
  >
    {texts.play[currentLanguage.value]}
  </button>
</div>

<style>
  .back {
    position: absolute;
    top: 16px;
    left: 16px;
  }

  .play {
    display: grid;
    justify-items: start;
    gap: 12px;
    max-width: 960px;
    margin: 0 auto;
    padding: 0 24px 48px;
  }
</style>
