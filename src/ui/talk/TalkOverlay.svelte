<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { tick } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import { personOf } from "../../media/presence";
  import type { TalkAction } from "../../talk/talkAction";
  import { theModerator, type PersonId } from "../../talk/talks";
  import type { OwnTalk, TalksView } from "../../talk/talksView";
  import { droppingKeyRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import CameraFrame from "../table/CameraFrame.svelte";
  import { ownFrameMedia, separatedFrameMedia, talkFrameMedia } from "../table/frameMedia";
  import { tableTexts } from "../table/tableTexts";
  import { largestPictureWidth } from "./largestPictureWidth";
  import PeopleList from "./PeopleList.svelte";
  import { personName, type NamedSeat } from "./personName";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    talk: OwnTalk;
    talks: TalksView;
    /** Who looks at it, as one of those in the talk. */
    ownPerson: PersonId;
    seats: readonly NamedSeat[];
    mesh: MediaMesh;
    ontalk: (action: TalkAction) => void;
    isSmall: boolean;
    /** Asks for the other one of the two sizes. */
    onresize: () => void;
  }

  const { talk, talks, ownPerson, seats, mesh, ontalk, isSmall, onresize }: Props = $props();
  const { own, others } = $derived(mesh);
  const titleId = $props.id();

  /** Up to this many people all pictures are equally large. */
  const equalPicturesUpTo = 4;

  /** Among more people the others fill the area better without the own picture between them. */
  const cornered = $derived(talk.people.length > equalPicturesUpTo ? ownPerson : undefined);
  const inGrid = $derived(talk.people.filter((person) => person !== cornered));

  const resizeText = $derived(texts[isSmall ? "makeLarge" : "makeSmall"][currentLanguage.value]);

  let overlay = $state<HTMLElement>();
  /** Changes only with the talk itself, not with who is in it. */
  const talkId = $derived(talk.id);

  /**
   * A beginning talk closes what would hide it and covers the table. Only once that is done can it
   * be told whether the keyboard focus went with it; a field someone types in elsewhere keeps it.
   */
  $effect(() => {
    if (talkId !== undefined) void tick().then(takeLostFocus);
  });

  function takeLostFocus() {
    const focused = document.activeElement;
    const isLost = focused === null || focused === document.body
      || focused.closest("[hidden], [inert]") !== null;
    if (isLost) overlay?.focus();
  }

  const everyone = $derived([theModerator, ...seats.map((seat) => seat.id)]);
  const outside = $derived(
    everyone.filter((person) => person !== ownPerson && !talk.people.includes(person)),
  );

  function mediaOf(person: PersonId) {
    if (person === ownPerson) return ownFrameMedia($own);
    if (talk.separatedFrom.includes(person)) return separatedFrameMedia;
    const other = $others.find(({ presence }) => personOf(presence) === person);
    return talkFrameMedia(other);
  }

  function cameraLabel(person: PersonId, name: string): string {
    const language = currentLanguage.value;
    return person === theModerator
      ? tableTexts.moderatorCamera[language]
      : tableTexts.camera[language](name);
  }
</script>

{#snippet picture(person: PersonId)}
  {@const name = personName(seats, person, currentLanguage.value)}
  <figure class:corner={person === cornered}>
    <div class="frame">
      <CameraFrame
        label={cameraLabel(person, name)}
        symbolCorner="bottom left"
        {...mediaOf(person)}
      />
      <button
        type="button"
        class="resize"
        title={resizeText}
        aria-label="{resizeText}: {name}"
        onkeydown={droppingKeyRepeats}
        onclick={onresize}
      ></button>
    </div>
    <figcaption title={name}>{name}</figcaption>
  </figure>
{/snippet}

<section bind:this={overlay} class:small={isSmall} tabindex="-1" aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.privateTalk[currentLanguage.value]}</h2>
  <div class="people" style:--picture-width={largestPictureWidth(inGrid.length)}>
    {#each inGrid as person (person)}
      {@render picture(person)}
    {/each}
  </div>
  <div class="foot">
    <div class="controls">
      {#if !isSmall && talks.mayAsk && outside.length > 0}
        <div class="ask-more">
          <h3>{texts.askMore[currentLanguage.value]}</h3>
          <PeopleList people={outside} {ownPerson} {seats} {talks} {mesh} {ontalk} />
        </div>
      {/if}
      <div class="buttons">
        <button type="button" onkeydown={droppingKeyRepeats} onclick={onresize}>
          {resizeText}
        </button>
        <button type="button" class="main" onclick={() => ontalk({ type: "leave" })}>
          {texts.returnToTable[currentLanguage.value]}
        </button>
      </div>
    </div>
    {#if cornered !== undefined}
      {@render picture(cornered)}
    {/if}
  </div>
</section>

<style>
  section {
    position: absolute;
    z-index: 1;
    inset: 0;
    display: grid;
    grid-template: auto minmax(120px, 1fr) auto / minmax(0, 1fr);
    gap: 12px;
    padding: 16px;
    background: var(--ground);
    overflow-y: auto;
  }

  h2 {
    text-align: center;
  }

  .people {
    --gap: 12px;
    --name-height: 26px;

    container-type: size;
    display: flex;
    flex-wrap: wrap;
    place-content: center;
    gap: var(--gap);
  }

  figure {
    width: var(--picture-width);
    margin: 0;
  }

  /* One line, so that how high a picture with its name is can be told in advance. */
  figcaption {
    overflow: hidden;
    font-weight: 700;
    line-height: var(--name-height);
    text-align: center;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .frame {
    position: relative;
  }

  /* Over the frame, which keeps its own name and what it tells. */
  .resize {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 2px solid transparent;
    border-radius: 6px;
    background: none;
  }

  .resize:hover {
    border-color: var(--ink);
  }

  /* The corner is beside the controls, so that it covers nobody. */
  .foot {
    display: grid;
    grid-template-columns: 1fr minmax(0, auto) 1fr;
    align-items: end;
    gap: 12px;
  }

  .controls {
    grid-column: 2;
    display: grid;
    justify-items: center;
    gap: 10px;
  }

  .corner {
    grid-column: 3;
    justify-self: end;
    width: clamp(96px, 12vw, 176px);
  }

  .ask-more {
    display: grid;
    justify-items: center;
    gap: 6px;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }

  /*
   * Small, it is a strip below the table, which it leaves free. Everything in it flows in one row,
   * so that as much as possible is left for the table.
   */
  .small {
    position: static;
    display: flex;
    flex-wrap: wrap;

    /* a strip too low for all of it starts at the top, so that scrolling reaches everything */
    place-content: safe center center;
    align-items: center;
    gap: 8px;
    padding: 8px 0 0;
  }

  .small .people,
  .small .foot {
    display: contents;
  }

  .small figure {
    width: 96px;
  }

  .small .buttons {
    flex-direction: column;
  }

  /* The pictures speak for themselves; the title goes on naming the overlay. */
  .small h2 {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
