<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Seat } from "../../table/game";
  import { lifeOf } from "../../table/life";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { pendingDeathsTexts as texts } from "./pendingDeathsTexts";

  interface Props {
    seats: readonly Seat[];
    onact: (action: ModeratorAction) => void;
  }

  const { seats, onact }: Props = $props();
  const headingId = $props.id();

  const pending = $derived(seats.filter((seat) => lifeOf(seat) === "pendingDeath"));
</script>

{#if pending.length > 0}
  <section aria-labelledby={headingId}>
    <h2 id={headingId}>{texts.pendingDeaths[currentLanguage.value]}</h2>
    <ul>
      {#each pending as seat (seat.id)}
        <li>
          <button
            type="button"
            class="main"
            onclick={() => onact({ type: "changeLife", seat: seat.id, life: "dead" })}
          >
            {texts.reveal[currentLanguage.value](seat.playerName)}
          </button>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  section {
    display: grid;
    gap: 10px;
    min-width: 0;
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  button {
    overflow-wrap: anywhere;
  }
</style>
