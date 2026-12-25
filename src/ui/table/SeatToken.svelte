<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Life } from "../../table/life";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatPlace } from "./circleLayout";
  import { lifeTexts } from "./lifeTexts";
  import NamePlate from "./NamePlate.svelte";
  import { nominationTexts } from "./nominationTexts";
  import { boxStyle } from "./placeStyle";
  import { roleFontSize } from "./roleFontSize";
  import type { SeatLabels } from "./seatLabels";
  import { tableTexts } from "./tableTexts";
  import TeamMark from "./TeamMark.svelte";

  interface Props {
    /** On the table; the picture itself is drawn there already. */
    place: SeatPlace;
    /** What the symbols in the picture mean. */
    pictureTitle?: string;
    playerName: string;
    labels: SeatLabels;
    /** A Pending Death is passed only to the Moderator's table. */
    life?: Life;
    /** Shown only for the dead, because the living always can. */
    canVote?: boolean;
    /** Raised in the current vote. */
    hand?: boolean;
    /** Nobody sits there at the moment. */
    absent?: boolean;
    /** Greyed out, because the Player is in a Private Talk. */
    away?: boolean;
    selected?: boolean;
    onselect: () => void;
  }

  const {
    place, pictureTitle, playerName, labels, life = "alive", canVote = false, hand = false,
    absent = false, away = false, selected = false, onselect,
  }: Props = $props();

  /** As many as the inner side has room for. */
  const mostMarkers = 2;

  const language = $derived(currentLanguage.value);
  const hasVoteInDeath = $derived(life === "dead" && canVote);
  const markers = $derived(labels.markers ?? []);
  const shownMarkers = $derived(markers.length > mostMarkers
    ? markers.slice(0, mostMarkers - 1)
    : markers);
  const furtherMarkers = $derived(markers.slice(shownMarkers.length).join(", "));
</script>

<!-- One button for all parts of the Seat, each of which stands on its own on the table. -->
<button type="button" class:away aria-pressed={selected} onclick={onselect}>
  <span
    class="picture"
    class:absent
    class:dead={life === "dead"}
    class:selected
    title={pictureTitle}
    style={boxStyle(place.picture)}
  >
    <NamePlate name={playerName} at={place.nameAt} isDead={life === "dead"} notes={labels.notes} />
  </span>
  {#if hand}
    <span class="hidden">{nominationTexts.handRaised[language]}</span>
  {/if}
  {#if life !== "alive"}
    <span class="hidden">{lifeTexts[life][language]}</span>
  {/if}
  {#if hasVoteInDeath}
    <span class="hidden">{lifeTexts.hasVote[language]}</span>
  {/if}
  {#if away}
    <span class="hidden">{tableTexts.away[language]}</span>
  {/if}
  <span
    class="disc"
    class:pending-death={life === "pendingDeath"}
    class:dead={life === "dead"}
    style={boxStyle(place.disc)}
    style:--team={labels.team?.colour}
    style:--disc-size="{place.disc.width}px"
  >
    {#if labels.role}<span
        class="role"
        style:font-size="{roleFontSize(labels.role, place.disc.width)}px"
      >{labels.role}</span>{/if}{#if labels.team}<span
        class="team"
        role="img"
        aria-label={labels.team.name}
        title={labels.team.name}><TeamMark team={labels.team} /></span>{/if}
  </span>
  {#if hand}
    <span
      class="sign"
      style={boxStyle(place.hand)}
      style:font-size="{place.hand.width * 0.8}px"
      aria-hidden="true">✋</span>
  {/if}
  {#if hasVoteInDeath}
    <span
      class="sign"
      style={boxStyle(place.vote)}
      style:font-size="{place.vote.width * 0.68}px"
      aria-hidden="true"
      title={lifeTexts.hasVote[language]}>🗳️</span>
  {/if}
  {#if markers.length > 0}
    <span
      class="inner-side {place.innerSide.from} {place.innerSide.align}"
      style={boxStyle(place.innerSide)}
      role="list"
    >
      {#each shownMarkers as marker, index (index)}
        <span class="marker" role="listitem" title={marker}>{marker}</span>
      {/each}
      {#if furtherMarkers !== ""}
        <span class="marker" role="listitem" title={furtherMarkers}>
          +{markers.length - shownMarkers.length}
          <span class="hidden">{furtherMarkers}</span>
        </span>
      {/if}
    </span>
  {/if}
</button>

<style>
  /* Takes no room itself, because all of its parts are placed on the table. */
  button {
    display: block;
    padding: 0;
    border: 0;
    background: none;
  }

  .picture,
  .disc,
  .sign,
  .inner-side {
    position: absolute;

    /* above the Envelopes, which pass behind all that is written */
    z-index: 1;
  }

  .picture {
    border-radius: 6px;
  }

  button:hover .picture:not(.selected) {
    box-shadow: 0 0 0 2px var(--ink);
  }

  .picture.selected {
    box-shadow: 0 0 0 3px var(--selection);
  }

  .picture.dead {
    backdrop-filter: grayscale(1) brightness(0.6);
  }

  .picture.absent {
    outline: 2px dashed var(--soft);
    outline-offset: -2px;
    background: color-mix(in srgb, var(--panel) 60%, transparent);
  }

  button:focus-visible {
    outline: none;
  }

  button:focus-visible :is(.picture, .disc) {
    outline: 3px solid var(--selection);
    outline-offset: 2px;
  }

  .away :is(.disc, .inner-side) {
    filter: grayscale(1);
    opacity: 0.5;
  }

  .disc {
    display: grid;
    place-items: center;
    border: 3px solid var(--team, var(--disc-edge));
    border-radius: 50%;
    background: var(--disc);
    color: var(--disc-ink);
  }

  /* A word that is too long even in the smallest letters breaks. */
  .role {
    max-width: 92%;
    font-family: var(--display);
    font-weight: 600;
    line-height: 1;
    hyphens: auto;
    overflow-wrap: anywhere;
  }

  /* Clear of a name of three lines. */
  .team {
    position: absolute;
    top: 1%;
    font-size: calc(var(--disc-size) * 0.18);
    line-height: 1;
  }

  .disc.pending-death {
    border: 4px solid var(--death);
    outline: 2px dotted var(--death);
    outline-offset: 1px;
  }

  /* The edge alone keeps the dark disc from vanishing into the ground, so no Team colours it. */
  .disc.dead {
    border-color: var(--fallen-edge);
    background: var(--fallen);
    color: var(--ink);
  }

  .sign {
    display: grid;
    place-content: center;
    line-height: 1;
    filter: drop-shadow(0 1px 1px #0006);
  }

  /* Told in words to assistive technology only. */
  .hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .inner-side {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2px;

    /* Its empty area belongs to nothing. */
    pointer-events: none;
  }

  .top {
    justify-content: flex-start;
  }

  /* The first one next to the disc. */
  .bottom {
    flex-direction: column-reverse;
    justify-content: flex-start;
  }

  .left {
    align-items: flex-start;
  }

  .center {
    align-items: center;
  }

  .right {
    align-items: flex-end;
  }

  .marker {
    flex: none;
    max-width: 100%;
    padding: 0 5px;
    border: 1px solid var(--marker-edge);
    border-radius: 3px;
    background: var(--marker);
    color: var(--marker-ink);
    font-size: 13px;
    font-weight: 500;
    line-height: 18px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    pointer-events: auto;
  }

  @media (prefers-reduced-motion: no-preference) {
    .picture,
    .disc,
    .sign,
    .inner-side {
      transition:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out,
        width 0.4s ease-in-out,
        height 0.4s ease-in-out;
    }
  }
</style>
