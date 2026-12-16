<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Arrival } from "../../session/moderatorSession";
  import type { Readable } from "../../session/readable";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { moderatorScreenTexts as texts } from "./moderatorScreenTexts";

  const { arrivals }: { arrivals: Readable<readonly Arrival[]> } = $props();
</script>

<section>
  <h2>{texts.waiting[currentLanguage.value]}</h2>
  {#if $arrivals.length === 0}
    <p class="soft">{texts.nobodyWaiting[currentLanguage.value]}</p>
  {:else}
    <ul>
      {#each $arrivals as arrival (arrival.id)}
        <li>{arrival.playerName}</li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  section {
    display: grid;
    gap: 10px;
    min-width: 0;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding: 7px 0;
    border-top: 1px solid var(--line);
    font-weight: 700;
    overflow-wrap: anywhere;
  }
</style>
