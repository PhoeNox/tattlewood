<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Life } from "../../table/life";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatSpace } from "./circleLayout";
  import { lifeTexts } from "./lifeTexts";
  import { nominationTexts } from "./nominationTexts";
  import type { SeatLabels } from "./seatLabels";
  import { tableTexts } from "./tableTexts";
  import TeamMark from "./TeamMark.svelte";

  interface Props {
    /** What the circle leaves to this Seat; it stands in an element as wide as its disc. */
    space: SeatSpace;
    playerName: string;
    labels: SeatLabels;
    /** A Pending Death is passed only to the Moderator's table. */
    life?: Life;
    /** Shown only for the dead, because the living always can. */
    canVote?: boolean;
    /** Raised in the current vote. */
    hand?: boolean;
    faded?: boolean;
    /** Greyed out as a whole, because the Player is in a Private Talk. */
    away?: boolean;
    selected?: boolean;
    onselect?: () => void;
  }

  const {
    space, playerName, labels, life = "alive", canVote = false, hand = false, faded = false,
    away = false, selected = false, onselect,
  }: Props = $props();

  const markers = $derived(labels.markers ?? []);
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
    style:--team={labels.team?.colour}
  >
    {#if labels.role}<span
        class="role"
        style:max-width="{space.labelWidth}cqi"
        style:padding-inline="{space.labelPadding}cqi"
        style:--font-size="{space.labelFontSize}cqi">{labels.role}</span>{/if}{#if labels.team}<span
        class="team"
        role="img"
        aria-label={labels.team.name}
        title={labels.team.name}><TeamMark team={labels.team} /></span>{/if}
  </span>
  {#if hand}<span
      class="sign hand"
      style:left="calc(50% + {space.handAt.x}cqi)"
      style:top="calc(50% + {space.handAt.y}cqi)"
      style:--largest="{space.largestHand}cqi"
      aria-hidden="true">✋</span>{/if}{#if hasVoteInDeath}<span
      class="sign vote"
      style:left="calc(50% + {space.voteAt.x}cqi)"
      style:top="calc(50% + {space.voteAt.y}cqi)"
      style:--largest="{space.largestVote}cqi"
      aria-hidden="true"
      title={lifeTexts.hasVote[currentLanguage.value]}>🗳️</span>{/if}
  <span
    class="caption {space.caption.side}"
    style:--width="{space.caption.width}cqi"
    style:--gap="{space.caption.gap}cqi"
  >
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
    {#if away}
      <span class="hidden">{tableTexts.away[currentLanguage.value]}</span>
    {/if}
    {#if labels.notes.length > 0}
      <span class="notes">
        {#each labels.notes as note (note)}
          <span class="note" title={note}>{note}</span>
        {/each}
      </span>
    {/if}
    {#if markers.length > 0}
      <span class="markers" role="list">
        {#each markers as marker, index (index)}
          <span class="marker" role="listitem" title={marker}>{marker}</span>
        {/each}
      </span>
    {/if}
  </span>
{/snippet}

{#if onselect}
  <button
    type="button"
    class="seat"
    class:away
    class:selected
    aria-pressed={selected}
    onclick={onselect}
  >
    {@render token()}
  </button>
{:else}
  <div class="seat" class:away class:selected>{@render token()}</div>
{/if}

<style>
  /* As large as the disc only; the caption and the signs stand beside it, outside the flow. */
  .seat {
    position: relative;
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    text-align: center;
  }

  .away {
    filter: grayscale(1);
    opacity: 0.5;
  }

  .disc {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 3px solid var(--team, var(--disc-edge));
    border-radius: 50%;
    background: var(--disc);
  }

  /*
   * A long name may reach beyond the disc, as far as the layout has kept room; a word longer still
   * breaks.
   */
  .role {
    flex: none;
    padding-block: 1px;
    border-radius: 4px;
    background: var(--disc);
    color: var(--disc-ink);
    font: 600 clamp(9px, var(--font-size), 17px) / 1 var(--display);
    text-align: center;
    overflow-wrap: anywhere;
  }

  /* Clear of a name of two lines. */
  .team {
    position: absolute;
    top: 2%;
    font-size: clamp(11px, 1.7cqi, 18px);
    line-height: 1;
  }

  .disc.faded {
    border-style: dashed;
    border-color: var(--disc);
    background: none;
  }

  /* after .faded, so that an absent Player's death still shows */
  .disc.pending-death {
    border: 4px solid var(--death);
    outline: 2px dotted var(--death);
    outline-offset: 2px;
  }

  /* The edge alone keeps the dark disc from vanishing into the ground, so no Team colours it. */
  .disc.dead {
    border-color: var(--fallen-edge);
    background: var(--fallen);
  }

  .name.dead {
    text-decoration: line-through;
  }

  /* On the corner of the frame nearest to the disc. */
  .sign {
    position: absolute;
    translate: -50% -50%;
    line-height: 1;
    filter: drop-shadow(0 1px 1px #0006);
  }

  .hand {
    font-size: min(clamp(18px, 3.5cqi, 24px), var(--largest));
  }

  .vote {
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
    border-color: var(--selection);
    box-shadow: 0 0 0 4px var(--selection);
  }

  /*
   * On the side of the disc towards the middle of the table, off the flow, so that a Seat keeps its
   * size.
   */
  .caption {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: var(--width);

    /* Its empty area belongs to nothing; only what is written takes clicks, for the button. */
    pointer-events: none;
  }

  .below,
  .above {
    left: 50%;
    translate: -50% 0;
  }

  .below {
    top: calc(100% + var(--gap));
  }

  .above {
    bottom: calc(100% + var(--gap));
    flex-direction: column-reverse;
  }

  .left,
  .right {
    top: 50%;
    translate: 0 -50%;
    width: max-content;
    max-width: var(--width);
  }

  .left {
    right: calc(100% + var(--gap));
    align-items: flex-end;
  }

  .right {
    left: calc(100% + var(--gap));
    align-items: flex-start;
  }

  .name,
  .note {
    max-width: 100%;
    padding: 0 5px;
    border-radius: 4px;
    background: var(--panel);
    line-height: 1.1;
    overflow-wrap: break-word;
    pointer-events: auto;
  }

  .name {
    font-size: clamp(13px, 1.9cqi, 19px);
    font-weight: 700;
  }

  .notes,
  .markers {
    display: flex;
    flex-direction: column;
    align-items: inherit;
    gap: 2px;
    max-width: 100%;
  }

  /* One line each, or at 15 Seats it reaches the next one's Markers. */
  .note {
    overflow: hidden;
    font-size: clamp(12px, 1.5cqi, 15px);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .marker {
    max-width: 100%;
    padding: 0 6px;
    border: 1px solid var(--marker-edge);
    border-radius: 3px;
    background: var(--marker);
    color: var(--marker-ink);
    font-size: clamp(12px, 1.6cqi, 14px);
    font-weight: 500;
    pointer-events: auto;
    line-height: 1.25;
    white-space: nowrap;

    /* one line each, so that a long Marker takes no more room; the Seat panel shows it whole */
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
