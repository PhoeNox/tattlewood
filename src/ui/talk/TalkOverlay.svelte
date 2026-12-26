<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import { theModerator, type PersonId } from "../../table/person";
  import type { Timer } from "../../table/timer";
  import type { OwnTalk } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { isFocusLost } from "../focusReturn";
  import CameraFrame from "../table/CameraFrame.svelte";
  import FrameButton from "../table/FrameButton.svelte";
  import { frameMedia, frameTitle, type FrameMedia, type FramePlace } from "../table/frameMedia";
  import { tableTexts } from "../table/tableTexts";
  import TimerLine from "../table/TimerLine.svelte";
  import { largestPictureWidth } from "./largestPictureWidth";
  import { onNewcomer } from "./onNewcomer.svelte";
  import { pageTalks } from "./pageTalks.svelte";
  import PeopleList from "./PeopleList.svelte";
  import { personName } from "./personName";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    talk: OwnTalk;
    mesh: MediaMesh;
    /** By the steady clock of this page. */
    timer: Timer | undefined;
    isSmall: boolean;
    /** Asks for the other one of the two sizes. */
    onresize: () => void;
  }

  const { talk, mesh, timer, isSmall, onresize }: Props = $props();
  const page = pageTalks();
  const { talks, ownPerson, seats } = $derived(page);
  const { own, others } = $derived(mesh);
  const titleId = $props.id();

  /** Up to this many people all pictures are equally large. */
  const equalPicturesUpTo = 4;

  /** Among more people the others fill the area better without the own picture between them. */
  const cornered = $derived(talk.people.length > equalPicturesUpTo ? ownPerson : undefined);
  const inGrid = $derived(talk.people.filter((person) => person !== cornered));

  const resizeText = $derived(texts[isSmall ? "makeLarge" : "makeSmall"][currentLanguage.value]);

  let overlay = $state<HTMLElement>();

  /**
   * A newcomer closes what would hide the talk, and one that begins covers the table. Only once
   * that is done can it be told whether the keyboard focus went with it; a field someone types in
   * elsewhere keeps it.
   */
  async function takeLostFocus() {
    await tick();
    if (isFocusLost()) overlay?.focus();
  }

  onMount(() => void takeLostFocus());
  onNewcomer(() => void takeLostFocus());

  const everyone = $derived([theModerator, ...seats.map((seat) => seat.id)]);
  const outside = $derived(
    everyone.filter((person) => person !== ownPerson && !talk.people.includes(person)),
  );

  const media = $derived({ viewer: ownPerson, own: $own, others: $others });
  const inTalk = $derived<FramePlace>({ at: "talk", separatedFrom: talk.separatedFrom });

  /** The button covers the frame, so it tells what the signs there mean, ahead of what it does. */
  function buttonTitle(shown: FrameMedia): string {
    return [frameTitle(shown, currentLanguage.value), resizeText]
      .filter((part) => part !== undefined)
      .join("\n");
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
  {@const shown = frameMedia(person, media, inTalk)}
  <figure class:corner={person === cornered}>
    <div class="frame">
      <CameraFrame label={cameraLabel(person, name)} {...shown} />
      <FrameButton
        title={buttonTitle(shown)}
        aria-label="{resizeText}: {name}"
        onclick={onresize}
      />
    </div>
    <figcaption title={name}>{name}</figcaption>
  </figure>
{/snippet}

<!--
  Even large it does without `lyingOver`: it closes neither by Escape nor by a click beside it, and
  the keys of the page act beside it.
-->
<section bind:this={overlay} class:small={isSmall} tabindex="-1" aria-labelledby={titleId}>
  <div class="head">
    <!-- Small, the pictures speak for themselves; the title goes on naming the overlay. -->
    <h2 id={titleId} class:visually-hidden={isSmall}>
      {texts.privateTalk[currentLanguage.value]}
    </h2>
    {#if timer}
      <TimerLine {timer} isTimeOnly={isSmall} />
    {/if}
  </div>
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
          <PeopleList people={outside} />
        </div>
      {/if}
      <div class="buttons">
        <button type="button" onclick={onresize}>
          {resizeText}
        </button>
        <button type="button" onclick={() => page.talk({ type: "leave" })}>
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
    background: var(--panel);
    overflow-y: auto;

    /* within the overlay, which reaches the edges of what it covers */
    outline-offset: -3px;
  }

  .head {
    --told-size: 18px;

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

  .small .head,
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
</style>
