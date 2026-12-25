<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { tick } from "svelte";
  import { focusClicked, type ButtonClick } from "../clickFocus";
  import { droppingKeyRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { InnerSide } from "./circleLayout";
  import { boxStyle } from "./placeStyle";
  import type { SeatTag } from "./seatLabels";
  import SeatTagButton from "./SeatTag.svelte";
  import { seatTagsTexts as texts } from "./seatTagsTexts";
  import type { Tagging } from "./tagging";
  import type { TipSide } from "./tipTrigger.svelte";

  interface Props {
    place: InnerSide;
    tags: readonly SeatTag[];
    tagging: Tagging;
    tipSide: TipSide;
    /** Greyed out with the rest of the Seat. */
    away: boolean;
  }

  const { place, tags, tagging, tipSide, away }: Props = $props();

  /** As many as the inner side has room for. */
  const mostRows = 2;

  let plus: HTMLButtonElement;
  /** Until "+n" is gone, which a dialog that it opened may still give the focus back to. */
  let hasOpenedFromFurther = false;

  const shown = $derived(tags.length > mostRows ? tags.slice(0, mostRows - 1) : tags);
  const further = $derived(tags.slice(shown.length).map(({ text }) => text));

  /** After a key press the focus stays at the Seat, on a button that takes nothing away. */
  function remove({ detail }: MouseEvent, tag: number) {
    if (detail === 0) plus.focus();
    tagging.onremove(tag);
  }

  function open(event: ButtonClick) {
    focusClicked(event);
    tagging.onopen();
  }

  function openFromFurther() {
    hasOpenedFromFurther = true;
    tagging.onopen();
  }

  /** A choice in the dialog can leave room for every tag, which takes "+n" away. */
  $effect(() => {
    if (further.length > 0 || !hasOpenedFromFurther) return;
    hasOpenedFromFurther = false;
    // only after the dialog is gone too is the focus known to be lost
    void tick().then(() => {
      if (document.activeElement === document.body) plus.focus();
    });
  });
</script>

<!-- Its empty area shows the plus at the mouse, unless a click there could be meant for another. -->
<span
  class="inner-side {place.from} {place.align}"
  class:may-cover={place.mayCover}
  style={boxStyle(place)}
>
  {#if tags.length > 0}
    <span class="list" role="list">
      {#each shown as tag (tag.id)}
        <SeatTagButton
          label={tagging.removeName(tag.text)}
          lines={[tag.text]}
          hint={texts.removes[currentLanguage.value]}
          {tipSide}
          {away}
          onclick={(event: MouseEvent) => remove(event, tag.id)}
        >
          {tag.text}
        </SeatTagButton>
      {/each}
      {#if further.length > 0}
        <SeatTagButton lines={further} {tipSide} {away} onclick={openFromFurther}>
          +{further.length}
          <span class="hidden">{further.join(", ")}</span>
        </SeatTagButton>
      {/if}
    </span>
  {/if}
  <button
    bind:this={plus}
    type="button"
    class="add"
    class:away
    aria-label={tagging.addName}
    onclick={open}
    onkeydown={droppingKeyRepeats}
  >+</button>
</span>

<style>
  /* A row each for the first tag and for the second with the plus. */
  .inner-side {
    position: absolute;
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    align-items: center;
    gap: 2px;
  }

  /* Hands the alignment on to the tags, which lie in the flex box of the inner side itself. */
  .list {
    display: contents;
    justify-content: inherit;
  }

  .list > :global(:first-child) {
    flex-basis: 100%;
    min-width: 0;
  }

  .list > :global(:nth-child(2)) {
    flex: 1 1 0;
    min-width: 0;
    max-width: max-content;
  }

  .top {
    align-content: flex-start;
  }

  /* The first one next to the disc. */
  .bottom {
    flex-wrap: wrap-reverse;
    align-content: flex-start;
  }

  .left {
    justify-content: flex-start;
  }

  .center {
    justify-content: center;
  }

  .right {
    justify-content: flex-end;
  }

  /* The box of a Seat further on would lie over the plus of this one. */
  .may-cover {
    pointer-events: none;
  }

  /*
   * Also while unseen it takes clicks, so in a crowded table the pictures, the discs and the middle
   * have to lie above it.
   */
  .add {
    position: relative;
    z-index: 0;
    flex: none;
    width: 22px;
    height: 20px;
    padding: 0;
    border: 1px dashed var(--soft);
    border-radius: 4px;
    background: color-mix(in srgb, var(--panel) 80%, transparent);
    line-height: 1;
    opacity: calc(var(--shown, 0) * var(--strength, 1));
    pointer-events: auto;
  }

  .inner-side:hover .add,
  .add:focus-visible {
    --shown: 1;
  }

  @media (hover: none) {
    .add {
      --shown: 1;
    }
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

  .away {
    --strength: 0.5;

    filter: grayscale(1);
  }

  @media (prefers-reduced-motion: no-preference) {
    .inner-side {
      transition:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out,
        width 0.4s ease-in-out,
        height 0.4s ease-in-out;
    }

    .add {
      transition: opacity 0.15s;
    }
  }
</style>
