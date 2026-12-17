<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Seat } from "../../table/game";
  import { lifeOf, type Life } from "../../table/life";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { seatLifeTexts as texts } from "./seatLifeTexts";

  interface Props {
    seat: Seat;
    onact: (action: ModeratorAction) => void;
  }

  const { seat, onact }: Props = $props();
  const headingId = $props.id();

  const lives: readonly Life[] = ["alive", "pendingDeath", "dead"];
</script>

<section aria-labelledby={headingId}>
  <h3 id={headingId}>{texts.title[currentLanguage.value]}</h3>
  <div class="lives">
    {#each lives as life (life)}
      <button
        type="button"
        class:pending-death={life === "pendingDeath"}
        aria-pressed={lifeOf(seat) === life}
        onclick={() => onact({ type: "changeLife", seat: seat.id, life })}
      >
        {texts[life][currentLanguage.value]}
      </button>
    {/each}
  </div>
  <p class="soft">{texts.secret[currentLanguage.value]}</p>
</section>

<style>
  section {
    display: grid;
    gap: 8px;
  }

  .lives {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  [aria-pressed="true"] {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--ground);
    font-weight: 700;
  }

  .pending-death[aria-pressed="true"] {
    border-color: var(--death);
    background: var(--death);
  }
</style>
