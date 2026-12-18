<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Life } from "../../table/life";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatSpace } from "./circleLayout";
  import { lifeTexts } from "./lifeTexts";
  import { nominationTexts } from "./nominationTexts";

  interface Props {
    /** What the circle leaves to this Seat; it stands in an element of that width. */
    space: SeatSpace;
    playerName: string;
    /** The name of a Role, shown on the disc. */
    role?: string;
    /** A Pending Death is passed only to the Moderator's table. */
    life?: Life;
    /** Shown only for the dead, because the living always can. */
    canVote?: boolean;
    /** Short lines under the name, such as "you". */
    notes?: readonly string[];
    markers?: readonly string[];
    /** Raised in the current vote. */
    hand?: boolean;
    faded?: boolean;
    selected?: boolean;
    onselect?: () => void;
  }

  const {
    space, playerName, role, life = "alive", canVote = false, notes = [], markers = [],
    hand = false, faded = false, selected = false, onselect,
  }: Props = $props();

  const hasVoteInDeath = $derived(life === "dead" && canVote);
</script>

{#snippet token()}
  <span
    class="disc"
    class:faded
    class:pending-death={life === "pendingDeath"}
    class:dead={life === "dead"}
    style:width="{space.discSize}cqi"
    style:height="{space.discSize}cqi"
  >
    {#if role}<span
        class="role"
        style:max-width="{space.width}cqi">{role}</span>{/if}{#if hand}<span
        class="hand {space.outwardSide}"
        style:--largest="{space.largestHand}cqi"
        aria-hidden="true">✋</span>{/if}{#if hasVoteInDeath}<span
        class="vote {space.outwardSide}"
        style:--largest="{space.largestVote}cqi"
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
    <span
      class="markers"
      role="list"
      style:left="calc({space.markers.left}cqi + {space.markers.gapX}px)"
      style:top="calc({space.markers.top}cqi + {space.markers.gapY}px)"
      style:translate="{space.markers.shiftX}% {space.markers.shiftY}%"
    >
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
    position: relative;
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
    border: 3px solid var(--edge);
    border-radius: 50%;
    background: var(--disc);
  }

  /* A long name may reach beyond the disc, but not beyond the Seat. */
  .role {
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

  .hand,
  .vote {
    position: absolute;
    line-height: 1;
    filter: drop-shadow(0 1px 1px #0006);
  }

  .right {
    left: 100%;
    translate: -20% -50%;
  }

  .left {
    left: 0;
    translate: -80% -50%;
  }

  .hand {
    top: 1px;
    font-size: min(clamp(18px, 3.5cqi, 24px), var(--largest));
  }

  /* Small and low, so that it clears the name of a Role above it. */
  .vote {
    top: 87%;
    font-size: min(clamp(14px, 2.7cqi, 19px), var(--largest));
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

  /* Off the flow, so that a Seat keeps its height. */
  .markers {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: max-content;
    max-width: 100%;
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
