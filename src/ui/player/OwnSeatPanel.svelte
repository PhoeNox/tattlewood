<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { playerScreenTexts as texts } from "./playerScreenTexts";

  const { playerName }: { playerName: string } = $props();
</script>

<section>
  <h2>{playerName}</h2>
  <p class="soft">{texts.waitingAdvice[currentLanguage.value]}</p>
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    overflow-wrap: anywhere;
  }
</style>
