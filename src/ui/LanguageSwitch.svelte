<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { languages } from "../language";
  import { currentLanguage } from "./currentLanguage.svelte";
  import { languageSwitchTexts as texts } from "./languageSwitchTexts";

  const ownNames = { de: "Deutsch", en: "English" };
</script>

<div role="group" aria-label={texts.label[currentLanguage.value]}>
  {#each languages as language (language)}
    <button
      type="button"
      lang={language}
      aria-pressed={language === currentLanguage.value}
      onclick={() => currentLanguage.choose(language)}
    >
      {ownNames[language]}
    </button>
  {/each}
</div>

<style>
  div {
    display: flex;
  }

  button {
    border-radius: 0;
  }

  button:first-child {
    border-radius: 5px 0 0 5px;
  }

  button:last-child {
    border-radius: 0 5px 5px 0;
  }

  button[aria-pressed="true"] {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--ground);
  }
</style>
