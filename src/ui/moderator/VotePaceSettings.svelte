<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { rememberedVotePace, rememberVotePace } from "./votePaceSetting";
  import { votePaceSettingsTexts as texts } from "./votePaceSettingsTexts";

  const remembered = rememberedVotePace() / 1000;
  let kept = $state(remembered);
  let seconds = $state(remembered);

  function keep() {
    if (Number.isFinite(seconds) && seconds >= 1 && seconds <= 30) {
      rememberVotePace(seconds * 1000);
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
    <input type="number" min="1" max="30" step="0.5" bind:value={seconds} onchange={keep} />
  </label>
</details>

<style>
  summary {
    font-family: var(--display);
    font-size: 1.2em;
    cursor: pointer;
  }

  summary .soft {
    font-family: var(--text);
    font-size: 0.8em;
  }

  p {
    margin: 10px 0;
  }

  label {
    display: grid;
    gap: 4px;
  }
</style>
