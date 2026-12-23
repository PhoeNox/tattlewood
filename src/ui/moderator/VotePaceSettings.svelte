<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import {
    longestVotePace, rememberedVotePace, rememberVotePace, shortestVotePace,
  } from "./votePaceSetting";
  import { votePaceSettingsTexts as texts } from "./votePaceSettingsTexts";

  const remembered = rememberedVotePace() / 1000;
  let kept = $state(remembered);
  let seconds = $state(remembered);

  function keep(event: Event & { currentTarget: HTMLInputElement }) {
    if (event.currentTarget.validity.valid) {
      const pace = Math.round(seconds * 1000);
      rememberVotePace(pace);
      kept = seconds;
    } else {
      seconds = kept;
    }
  }
</script>

<details>
  <summary>
    <span>{texts.heading[currentLanguage.value]}</span>
    <span class="soft">{texts.seconds[currentLanguage.value](kept)}</span>
  </summary>
  <p class="soft">{texts.purpose[currentLanguage.value]}</p>
  <label>
    {texts.label[currentLanguage.value]}
    <input
      type="number"
      required
      min={shortestVotePace / 1000}
      max={longestVotePace / 1000}
      step="0.1"
      title={texts.shortPaces[currentLanguage.value]}
      bind:value={seconds}
      onchange={keep}
    />
  </label>
</details>

<style>
  p {
    margin: 10px 0;
  }

  label {
    display: grid;
    gap: 4px;
  }
</style>
