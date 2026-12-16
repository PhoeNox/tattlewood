<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "./currentLanguage.svelte";
  import GameChoice from "./gameChoice/GameChoice.svelte";
  import { gameChoiceTexts } from "./gameChoice/gameChoiceTexts";
  import LanguageSwitch from "./LanguageSwitch.svelte";
  import StartScreen from "./start/StartScreen.svelte";
  import StorageNotice from "./StorageNotice.svelte";

  let isChoosingGame = $state(false);

  currentLanguage.restore();

  $effect(() => {
    document.documentElement.lang = currentLanguage.value;
  });
</script>

<header>
  <button
    type="button"
    aria-pressed={isChoosingGame}
    onclick={() => (isChoosingGame = !isChoosingGame)}
  >
    {gameChoiceTexts.title[currentLanguage.value]}
  </button>
  <LanguageSwitch />
</header>
<main hidden={!isChoosingGame}>
  <GameChoice />
</main>
<div hidden={isChoosingGame}>
  <StartScreen />
</div>
<StorageNotice />

<style>
  header {
    position: absolute;
    top: 16px;
    right: 16px;
    display: flex;
    gap: 12px;
  }
</style>
