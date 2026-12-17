<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Arrival, ArrivalId } from "../../session/moderatorSession";
  import type { Readable } from "../../session/readable";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { seatHandOverTexts as texts } from "./seatHandOverTexts";

  interface Props {
    arrivals: Readable<readonly Arrival[]>;
    onhandover: (arrival: ArrivalId) => void;
  }

  const { arrivals, onhandover }: Props = $props();

  const headingId = $props.id();
</script>

<section aria-labelledby={headingId}>
  <h3 id={headingId}>{texts.heading[currentLanguage.value]}</h3>
  {#if $arrivals.length === 0}
    <p class="soft">{texts.nobodyWaiting[currentLanguage.value]}</p>
  {:else}
    <p class="soft">{texts.advice[currentLanguage.value]}</p>
    {#each $arrivals as arrival (arrival.id)}
      <button type="button" onclick={() => onhandover(arrival.id)}>
        {texts.handOver[currentLanguage.value](arrival.playerName)}
      </button>
    {/each}
  {/if}
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    margin-top: 24px;
    overflow-wrap: anywhere;
  }

  button {
    justify-self: start;
  }
</style>
