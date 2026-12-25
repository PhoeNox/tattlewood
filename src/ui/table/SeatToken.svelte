<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Life } from "../../table/life";
  import type { ShownVote } from "../../table/shownVote";
  import { droppingKeyRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatPlace } from "./circleLayout";
  import { lifeTexts } from "./lifeTexts";
  import NamePlate from "./NamePlate.svelte";
  import type { NominationPart } from "./nominationPart";
  import { nominationTexts } from "./nominationTexts";
  import { boxStyle, menuAnchor, sideTowardsMiddle, within } from "./placeStyle";
  import RoleDisc from "./RoleDisc.svelte";
  import type { SeatLabels } from "./seatLabels";
  import SeatTags from "./SeatTags.svelte";
  import { tableTexts } from "./tableTexts";
  import type { Tagging } from "./tagging";
  import VoteMark from "./VoteMark.svelte";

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
    /** In the open Nomination. */
    part?: NominationPart;
    /** Raised in the latest Nomination. */
    hand?: boolean;
    /** Shown on the disc instead of the Role. */
    vote?: ShownVote;
    /** Nobody sits there at the moment. */
    absent?: boolean;
    /** Greyed out, because the Player is in a Private Talk. */
    away?: boolean;
    /** Beside the picture. */
    isMenuOpen?: boolean;
    /** At a click on the picture, which has the focus then. */
    onselect: () => void;
    /** At a click on the disc, which is a button only with it. */
    ondisc?: () => void;
    /** For the inner side. */
    tagging: Tagging;
  }

  const {
    place, pictureTitle, playerName, labels, life = "alive", canVote = false, part,
    hand = false, vote, absent = false, away = false, isMenuOpen = false, onselect, ondisc, tagging,
  }: Props = $props();

  const language = $derived(currentLanguage.value);
  const hasVoteInDeath = $derived(life === "dead" && canVote);
  const title = $derived.by(() => {
    const vote = hasVoteInDeath ? lifeTexts.hasVote[language] : undefined;
    const parts = [pictureTitle, vote].filter((part) => part !== undefined);
    return parts.length > 0 ? parts.join("\n") : undefined;
  });
  const discLabel = $derived.by(() => {
    if (vote !== undefined) {
      return `${nominationTexts.voteOf[language](playerName)}: ${toldVote(vote)}`;
    }
    const roleOf = tableTexts.roleOf[language](playerName);
    const shown = [labels.role, labels.caption, labels.team?.name]
      .filter((part) => part !== undefined);
    return shown.length > 0 ? `${roleOf}: ${shown.join(", ")}` : roleOf;
  });
  const tipSide = $derived(sideTowardsMiddle(place));

  function toldVote(shown: ShownVote): string {
    if (typeof shown === "number") return nominationTexts.countSoFar[language](shown);
    return nominationTexts[shown === "raised" ? "handRaised" : shown][language];
  }

  /** Not every browser gives the focus to a button that is clicked. */
  function select(event: MouseEvent & { currentTarget: HTMLElement }) {
    event.currentTarget.focus();
    onselect();
  }
</script>

<!-- Each part of the Seat stands on its own on the table, and takes clicks for one thing. -->
<button
  type="button"
  class="picture"
  class:absent
  class:dead={life === "dead"}
  {title}
  aria-expanded={isMenuOpen}
  style={boxStyle(place.picture)}
  style:anchor-name={isMenuOpen ? menuAnchor : undefined}
  onclick={select}
  onkeydown={droppingKeyRepeats}
>
  <NamePlate
    name={playerName}
    at={place.nameAt}
    noteLine={place.noteLine && within(place.noteLine, place.picture)}
    isDead={life === "dead"}
    {part}
    notes={labels.notes}
  />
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
    {vote}
    told={labels.told}
    {tipSide}
    size={place.disc.width}
    {life}
    onclick={ondisc}
  />
</div>
{#if hand && vote === undefined}
  <span
    class="sign hand"
    style={boxStyle(place.hand)}
    style:font-size="{place.hand.width * 0.7}px"
    aria-hidden="true"><VoteMark shows="hand" /></span>
{/if}
{#if hasVoteInDeath}
  <span
    class="sign"
    style={boxStyle(place.vote)}
    style:font-size="{place.vote.width * 0.68}px"
    aria-hidden="true">🗳️</span>
{/if}
<SeatTags place={place.innerSide} tags={labels.tags ?? []} {tagging} {tipSide} {away} />

<style>
  .picture,
  .disc-place,
  .sign {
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

  /* Its corners would take the clicks of the plus beside the disc. */
  .disc-place {
    border-radius: 50%;
  }

  .picture:hover {
    box-shadow: 0 0 0 2px var(--ink);
  }

  .picture[aria-expanded="true"] {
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

  /* Without letting anything through, so that what the disc shows stays readable. */
  .away {
    --disc: var(--disc-away);
    --disc-ink: var(--ink);
    --fallen-edge: var(--edge);

    filter: grayscale(1);
  }

  .sign {
    display: grid;
    place-content: center;
    line-height: 1;
    filter: drop-shadow(0 1px 1px #0006);

    /* What lies beneath it takes the click. */
    pointer-events: none;
  }

  .hand {
    border: 1px solid var(--soft);
    border-radius: 50%;
    background: var(--panel);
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

  @media (prefers-reduced-motion: no-preference) {
    .picture,
    .disc-place,
    .sign {
      transition:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out,
        width 0.4s ease-in-out,
        height 0.4s ease-in-out;
    }
  }
</style>
