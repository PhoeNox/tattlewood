<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { SeatId } from "../../table/game";
  import type { ShownVote } from "../../table/shownVote";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatPlace } from "./circleLayout";
  import { lifeTexts } from "./lifeTexts";
  import NamePlate from "./NamePlate.svelte";
  import { nominationTexts } from "./nominationTexts";
  import { boxStyle, menuAnchor, sideTowardsMiddle, within } from "./placeStyle";
  import RoleDisc from "./RoleDisc.svelte";
  import type { SeatClicks } from "./seatClicks";
  import SeatTags from "./SeatTags.svelte";
  import type { ShownSeat } from "./shownSeat";
  import { tableTexts } from "./tableTexts";
  import SignMark from "./SignMark.svelte";

  interface Props {
    /** On the table; the picture itself is drawn there already. */
    place: SeatPlace;
    /** What the symbols in the picture mean. */
    pictureTitle?: string;
    id: SeatId;
    shown: ShownSeat;
    /** Greyed out, because the Player is in a Private Talk. */
    away?: boolean;
    /** The place of the raised Hand among all of them. */
    handNumber?: number;
    /** Beside the picture. */
    isMenuOpen?: boolean;
    clicks: SeatClicks;
  }

  const {
    place, pictureTitle, id, shown, away = false, handNumber, isMenuOpen = false, clicks,
  }: Props = $props();
  // each on its own, so that a new value draws anew only what differs
  const {
    playerName, role, team, isNoted, caption, told, notes, life, canVote, part, hasVoted, vote,
    absent = false, tags, addTagName,
  } = $derived(shown);
  const { ondisc } = $derived(clicks);

  const language = $derived(currentLanguage.value);
  const hasVoteInDeath = $derived(life === "dead" && canVote);
  const toldHand = $derived(handNumber && tableTexts.handRaised[language](handNumber));
  const title = $derived.by(() => {
    const vote = hasVoteInDeath ? lifeTexts.hasVote[language] : undefined;
    const parts = [pictureTitle, toldHand, vote].filter((part) => part !== undefined);
    return parts.length > 0 ? parts.join("\n") : undefined;
  });
  const discLabel = $derived.by(() => {
    if (vote !== undefined) {
      return `${nominationTexts.voteOf[language](playerName)}: ${toldVote(vote)}`;
    }
    const roleOf = tableTexts.roleOf[language](playerName);
    const onDisc = [role, caption, team?.name].filter((part) => part !== undefined);
    return onDisc.length > 0 ? `${roleOf}: ${onDisc.join(", ")}` : roleOf;
  });
  const tipSide = $derived(sideTowardsMiddle(place));

  function toldVote(vote: ShownVote): string {
    if (typeof vote === "number") return nominationTexts.countSoFar[language](vote);
    return nominationTexts[vote === "raised" ? "voted" : vote][language];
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
  onclick={() => clicks.onpicture(id)}
>
  <NamePlate
    name={playerName}
    at={place.nameAt}
    noteLine={place.noteLine && within(place.noteLine, place.picture)}
    isDead={life === "dead"}
    {part}
    {notes}
  />
  {#if hasVoted}
    <span class="visually-hidden">{nominationTexts.voted[language]}</span>
  {/if}
  {#if toldHand !== undefined}
    <span class="visually-hidden">{toldHand}</span>
  {/if}
  {#if life !== "alive"}
    <span class="visually-hidden">{lifeTexts[life][language]}</span>
  {/if}
  {#if hasVoteInDeath}
    <span class="visually-hidden">{lifeTexts.hasVote[language]}</span>
  {/if}
  {#if away}
    <span class="visually-hidden">{tableTexts.away[language]}</span>
  {/if}
</button>
<div class="disc-place" class:away style={boxStyle(place.disc)}>
  <RoleDisc
    label={discLabel}
    {role}
    {team}
    {isNoted}
    {caption}
    {vote}
    {told}
    {tipSide}
    size={place.disc.width}
    {life}
    onclick={ondisc && (() => ondisc(id))}
  />
</div>
{#if hasVoted && vote === undefined}
  <span
    class="sign vote"
    style={boxStyle(place.vote)}
    style:font-size="{place.vote.width * 0.7}px"
    aria-hidden="true"><SignMark shows="hand" /></span>
{/if}
{#if hasVoteInDeath}
  <span
    class="sign"
    style={boxStyle(place.voteInDeath)}
    style:font-size="{place.voteInDeath.width * 0.68}px"
    aria-hidden="true">🗳️</span>
{/if}
<SeatTags
  place={place.innerSide}
  {tags}
  addName={addTagName}
  {tipSide}
  {away}
  onopen={() => clicks.ontags(id)}
  onremove={(tag: number) => clicks.onremovetag(id, tag)}
/>

<style>
  .picture,
  .disc-place,
  .sign {
    position: absolute;

    /* above the Envelopes, which pass behind all that is written */
    z-index: 1;
    transition: var(--movement);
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

  .vote {
    border: 1px solid var(--soft);
    border-radius: 50%;
    background: var(--panel);
  }
</style>
