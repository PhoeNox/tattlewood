<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Arrival, ArrivalId } from "../../session/moderatorSession";
  import type { Readable } from "../../session/readable";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { moderatorScreenTexts as texts } from "./moderatorScreenTexts";

  interface Props {
    arrivals: Readable<readonly Arrival[]>;
    onadmit: (arrival: ArrivalId) => void;
  }

  const { arrivals, onadmit }: Props = $props();

  const headingId = $props.id();
</script>

<section aria-labelledby={headingId}>
  <h2 id={headingId}>{texts.waiting[currentLanguage.value]}</h2>
  {#if $arrivals.length === 0}
    <p class="soft">{texts.nobodyWaiting[currentLanguage.value]}</p>
  {:else}
    <ul>
      {#each $arrivals as arrival (arrival.id)}
        <li>
          <span>{arrival.playerName}</span>
          <button
            type="button"
            aria-label={texts.admitPlayer[currentLanguage.value](arrival.playerName)}
            onclick={() => onadmit(arrival.id)}
          >
            {texts.admit[currentLanguage.value]}
          </button>
        </li>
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
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    padding: 7px 0;
    border-top: 1px solid var(--line);
  }

  span {
    min-width: 0;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  button {
    flex: none;
  }
</style>
