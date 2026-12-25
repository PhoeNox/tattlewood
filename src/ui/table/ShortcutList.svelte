<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { keyName, pageShortcuts } from "./shortcuts.svelte";
  import { shortcutTexts as texts } from "./shortcutTexts";

  const shortcuts = pageShortcuts();
</script>

<details>
  <summary>{texts.heading[currentLanguage.value]}</summary>
  <ul>
    {#each shortcuts.offered as { id, label } (id)}
      <li><kbd>{keyName(id, currentLanguage.value)}</kbd> <span>{label}</span></li>
    {/each}
  </ul>
</details>

<style>
  ul {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 6px 10px;
    margin: 10px 0 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: baseline;
  }

  kbd {
    justify-self: start;
    padding: 1px 7px;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: var(--raised);
    font: inherit;
    font-size: 15px;
  }
</style>
