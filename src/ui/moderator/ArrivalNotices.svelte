<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Readable } from "../../session/readable";
  import type { Arrival, ArrivalId } from "../../session/seatLinks";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { arrivalListTexts as texts } from "./arrivalListTexts";

  interface Props {
    arrivals: Readable<readonly Arrival[]>;
    onadmit: (arrival: ArrivalId) => void;
  }

  const { arrivals, onadmit }: Props = $props();
</script>

<ul aria-label={texts.waiting[currentLanguage.value]} aria-live="polite">
  {#each $arrivals as { id, playerName } (id)}
    <li class="notice">
      <span>{texts.playerWaits[currentLanguage.value](playerName)}</span>
      <button
        type="button"
        aria-label={texts.admitPlayer[currentLanguage.value](playerName)}
        onclick={() => onadmit(id)}
      >
        {texts.admit[currentLanguage.value]}
      </button>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    justify-items: end;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
