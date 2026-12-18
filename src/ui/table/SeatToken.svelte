<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Life } from "../../table/life";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { lifeTexts } from "./lifeTexts";
  import { nominationTexts } from "./nominationTexts";

  interface Props {
    playerName: string;
    /** The name of a Role, shown on the disc. */
    role?: string;
    /** A Pending Death is passed only to the Moderator's table. */
    life?: Life;
    /** Shown only for the dead, because the living always can. */
    canVote?: boolean;
    /** Short lines under the name, such as "you". */
    notes?: readonly string[];
    /** Set beside the disc, where the circle has room. */
    markers?: readonly string[];
    /** Raised in the current vote. */
    hand?: boolean;
    faded?: boolean;
    selected?: boolean;
    onselect?: () => void;
  }

  const {
    playerName, role, life = "alive", canVote = false, notes = [], markers = [], hand = false,
    faded = false, selected = false, onselect,
  }: Props = $props();

  const hasVoteInDeath = $derived(life === "dead" && canVote);
</script>

{#snippet token()}
  <span
    class="disc"
    class:faded
    class:pending-death={life === "pendingDeath"}
    class:dead={life === "dead"}
  >
    {#if role}<span class="role">{role}</span>{/if}{#if hand}<span
        class="hand"
        aria-hidden="true">✋</span>{/if}{#if hasVoteInDeath}<span
        class="vote"
        aria-hidden="true"
        title={lifeTexts.hasVote[currentLanguage.value]}>🗳️</span>{/if}
  </span>
  <span class="name" class:dead={life === "dead"}>{playerName}</span>
  {#if hand}
    <span class="hidden">{nominationTexts.handRaised[currentLanguage.value]}</span>
  {/if}
  {#if life !== "alive"}
    <span class="life">{lifeTexts[life][currentLanguage.value]}</span>
  {/if}
  {#if hasVoteInDeath}
    <span class="hidden">{lifeTexts.hasVote[currentLanguage.value]}</span>
  {/if}
  {#each notes as note (note)}
    <span class="note" title={note}>{note}</span>
  {/each}
  {#if markers.length > 0}
    <span class="markers" role="list">
      {#each markers as marker, index (index)}
        <span class="marker" role="listitem" title={marker}>{marker}</span>
      {/each}
    </span>
  {/if}
{/snippet}

{#if onselect}
  <button type="button" class="seat" class:selected aria-pressed={selected} onclick={onselect}>
    {@render token()}
  </button>
{:else}
  <div class="seat" class:selected>{@render token()}</div>
{/if}

<style>
  .seat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    text-align: center;
  }

  .disc {
    position: relative;
    display: grid;
    place-content: center;
    width: var(--disc-size);
    height: var(--disc-size);
    border: 3px solid var(--edge);
    border-radius: 50%;
    background: var(--disc);
  }

  /* A long name may reach beyond the disc, but not beyond the Seat. */
  .role {
    max-width: min(17cqi, 0.98 * var(--chord));
    padding: 1px 3px;
    border-radius: 4px;
    background: var(--disc);
    color: var(--disc-ink);
    font: 600 clamp(11px, 2.1cqi, 17px) / 1 var(--display);
    text-align: center;
  }

  .disc.faded {
    border-style: dashed;
    background: none;
  }

  /* after .faded, so that an absent Player's death still shows */
  .disc.pending-death {
    border: 4px solid var(--death);
    outline: 2px dotted var(--death);
    outline-offset: 2px;
  }

  .disc.dead {
    background: var(--fallen);
  }

  .name.dead {
    text-decoration: line-through;
  }

  /* Away from the centre, because Markers take the room towards it or above the disc. */
  .hand,
  .vote {
    position: absolute;
    left: calc(50% + var(--outward, 1) * 50%);
    translate: calc(-50% + var(--outward, 1) * 30%) -50%;
    line-height: 1;
    filter: drop-shadow(0 1px 1px #0006);
  }

  .hand {
    top: 1px;
    font-size: min(clamp(18px, 3.5cqi, 24px), 0.19 * var(--chord));
  }

  /* Small and low, so that it clears the name of a Role above it. */
  .vote {
    top: 87%;
    font-size: min(clamp(14px, 2.7cqi, 19px), 0.145 * var(--chord));
  }

  /* Told in words to assistive technology only, because a line more would not fit at 15 Seats. */
  .life,
  .hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  button.seat:hover .disc {
    border-color: var(--ink);
  }

  .selected .disc {
    border-color: var(--lantern);
    box-shadow: 0 0 0 4px var(--lantern);
  }

  .name,
  .note {
    max-width: 100%;
    padding: 0 5px;
    border-radius: 4px;
    background: var(--ground);
    line-height: 1.1;
    overflow-wrap: anywhere;
  }

  .name {
    font-size: clamp(13px, 2.6cqi, 19px);
    font-weight: 700;
  }

  /* One line each and narrower than the Seat, or at 15 Seats it reaches the next one's Markers. */
  .note {
    max-width: 90%;
    overflow: hidden;
    font-size: clamp(12px, 2cqi, 15px);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Off the flow, so that a Seat keeps its height; the circle says where there is room. */
  .markers {
    position: absolute;
    top: var(--room-top);
    left: var(--room-left);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: max-content;
    max-width: min(17cqi, 0.98 * var(--chord));
    translate: var(--room-shift);
  }

  .marker {
    max-width: 100%;
    padding: 0 6px 0 4px;
    border-radius: 3px 9px 9px 3px;
    background: var(--lantern);
    color: var(--lantern-ink);
    font-size: clamp(12px, 2cqi, 14px);
    font-weight: 500;
    line-height: 1.25;
    white-space: nowrap;

    /* one line each, so that a long Marker takes no more room; the Seat panel shows it whole */
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
