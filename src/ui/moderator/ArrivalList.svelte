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

  const headingId = $props.id();
</script>

<section aria-labelledby={headingId}>
  <h2 id={headingId}>{texts.waiting[currentLanguage.value]}</h2>
  {#if $arrivals.length > 1}
    <span class="count">{$arrivals.length}</span>
  {/if}
  {#if $arrivals.length === 0}
    <p class="soft">{texts.nobodyWaiting[currentLanguage.value]}</p>
  {:else}
    <ul>
      {#each $arrivals as arrival (arrival.id)}
        <li>
          <span class="name" title={arrival.playerName}>{arrival.playerName}</span>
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
    --headline-size: clamp(17px, 6cqi, 20px);

    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: center;
    gap: 2px 8px;
    min-width: 0;
    font-size: 16px;
  }

  .count {
    padding: 0 7px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--panel);
    font-weight: 700;
    line-height: 1.25;
  }

  /*
   * Leaves the rest of the middle to the next step, but shows at least the first of them in full.
   * Whoever follows is counted above, and moves up as the first one gets a Seat.
   */
  ul {
    flex-basis: 100%;
    max-height: max(35px, 100cqh - 200px);
    margin: 0;
    padding: 0;
    list-style: none;
    overflow-y: auto;
    scrollbar-width: thin;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    align-items: center;
    justify-content: space-between;
    padding: 3px;
    border-top: 1px solid var(--line);
  }

  .name {
    min-width: 0;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  button {
    flex: none;
    padding-block: 2px;
  }

  @container (height < 290px) {
    li {
      flex-wrap: nowrap;
    }

    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    button {
      font-size: 14px;
    }
  }

  /* There is no room for both beside each other. */
  @container (width < 200px) {
    ul {
      max-height: max(60px, 100cqh - 200px);
    }

    li {
      flex-direction: column;
    }

    .name {
      max-width: 100%;
    }
  }
</style>
