<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Life } from "../../table/life";
  import { droppingKeyRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatPlace } from "./circleLayout";
  import { lifeTexts } from "./lifeTexts";
  import NamePlate from "./NamePlate.svelte";
  import { nominationTexts } from "./nominationTexts";
  import { boxStyle } from "./placeStyle";
  import RoleDisc from "./RoleDisc.svelte";
  import type { SeatLabels } from "./seatLabels";
  import { tableTexts } from "./tableTexts";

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
    /** At a click on the picture. */
    onselect: () => void;
    /** At a click on the disc, which is a button only with it. */
    ondisc?: () => void;
    /** At a click on a Marker, which only the Moderator's table has. */
    onmarker?: () => void;
  }

  const {
    place, pictureTitle, playerName, labels, life = "alive", canVote = false, hand = false,
    absent = false, away = false, selected = false, onselect, ondisc, onmarker,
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
  const title = $derived.by(() => {
    const vote = hasVoteInDeath ? lifeTexts.hasVote[language] : undefined;
    const parts = [pictureTitle, vote].filter((part) => part !== undefined);
    return parts.length > 0 ? parts.join("\n") : undefined;
  });
  const discLabel = $derived.by(() => {
    const roleOf = tableTexts.roleOf[language](playerName);
    const shown = [labels.role, labels.caption, labels.team?.name]
      .filter((part) => part !== undefined);
    return shown.length > 0 ? `${roleOf}: ${shown.join(", ")}` : roleOf;
  });
  /** Towards the middle of the table, where there is room. */
  const tipSide = $derived.by(() => {
    const { from, align } = place.innerSide;
    if (from === "middle") return align === "left" ? "right" : "left";
    return from === "top" ? "bottom" : "top";
  });
</script>

<!-- Each part of the Seat stands on its own on the table, and takes clicks for one thing. -->
<button
  type="button"
  class="picture"
  class:absent
  class:dead={life === "dead"}
  {title}
  aria-pressed={selected}
  style={boxStyle(place.picture)}
  onclick={onselect}
  onkeydown={droppingKeyRepeats}
>
  <NamePlate name={playerName} at={place.nameAt} isDead={life === "dead"} notes={labels.notes} />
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
</button>
<div class="disc-place" class:away style={boxStyle(place.disc)}>
  <RoleDisc
    label={discLabel}
    role={labels.role}
    team={labels.team}
    isNoted={labels.isNoted}
    caption={labels.caption}
    told={labels.told}
    {tipSide}
    size={place.disc.width}
    {life}
    onclick={ondisc}
  />
</div>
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
    aria-hidden="true">🗳️</span>
{/if}
{#if markers.length > 0}
  <span
    class:away
    class="inner-side {place.innerSide.from} {place.innerSide.align}"
    style={boxStyle(place.innerSide)}
    role="list"
  >
    {#each shownMarkers as marker, index (index)}
      <span class="tag" role="listitem">
        <button
          type="button"
          class="marker"
          title={marker}
          onclick={onmarker}
          onkeydown={droppingKeyRepeats}
        >{marker}</button>
      </span>
    {/each}
    {#if furtherMarkers !== ""}
      <span class="tag" role="listitem">
        <button
          type="button"
          class="marker"
          title={furtherMarkers}
          onclick={onmarker}
          onkeydown={droppingKeyRepeats}
        >
          +{markers.length - shownMarkers.length}
          <span class="hidden">{furtherMarkers}</span>
        </button>
      </span>
    {/if}
  </span>
{/if}

<style>
  .picture,
  .disc-place,
  .sign,
  .inner-side {
    position: absolute;

    /* above the Envelopes, which pass behind all that is written */
    z-index: 1;
  }

  .picture {
    display: block;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: none;
  }

  .picture:hover {
    box-shadow: 0 0 0 2px var(--ink);
  }

  .picture[aria-pressed="true"] {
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

  /* Also of someone absent, whose dashed edge is an outline as well. */
  .picture:focus-visible {
    outline: 3px solid var(--selection);
    outline-offset: 2px;
  }

  .away {
    filter: grayscale(1);
    opacity: 0.5;
  }

  .sign {
    display: grid;
    place-content: center;
    line-height: 1;
    filter: drop-shadow(0 1px 1px #0006);

    /* What lies beneath it takes the click. */
    pointer-events: none;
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

  .tag {
    display: flex;
    flex: none;
    max-width: 100%;
  }

  .marker {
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

  .marker:hover {
    border-color: var(--marker-ink);
  }

  @media (prefers-reduced-motion: no-preference) {
    .picture,
    .disc-place,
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
