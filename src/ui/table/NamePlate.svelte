<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatPlace } from "./circleLayout";
  import type { NominationPart } from "./nominationPart";
  import { nominationTexts } from "./nominationTexts";
  import { boxStyle } from "./placeStyle";
  import type { Box } from "./tableGeometry";

  interface Props {
    name: string;
    /** The edge of the picture along which it lies. */
    at: SeatPlace["nameAt"];
    isDead?: boolean;
    /** Takes the second line, and the notes a line of their own. */
    part?: NominationPart;
    /** The first one matters most and is written smaller instead of being cut off. */
    notes?: readonly string[];
    /**
     * Within the picture, for the notes beside a part in a Nomination. Without it they are hidden,
     * and the title of the part shows them.
     */
    noteLine?: Box;
  }

  const { name, at, isDead = false, part, notes = [], noteLine }: Props = $props();

  const told = $derived(notes.join(", "));
  const hasHiddenNotes = $derived(part !== undefined && noteLine === undefined && told !== "");
</script>

{#snippet noted()}
  <span class="notes" title={told} style:--letters={notes[0].length}>
    {#each notes as note (note)}
      <span>{note}</span>
    {/each}
  </span>
{/snippet}

<span class="plate {at}">
  <span class="name" class:dead={isDead} title={name}>{name}</span>
  {#if part}
    <span class="part" title={hasHiddenNotes ? told : undefined}>
      <span class="label {part}">{nominationTexts[part][currentLanguage.value]}</span>
    </span>
  {:else if notes.length > 0}
    {@render noted()}
  {/if}
</span>
{#if part && noteLine && notes.length > 0}
  <span class="note-line" style={boxStyle(noteLine)}>{@render noted()}</span>
{/if}
{#if hasHiddenNotes}
  <span class="hidden">{told}</span>
{/if}

<style>
  /*
   * Lies over a picture, as wide as it, and is as high as the layout of the circle expects. Goes on
   * with the ring around the picture of whoever speaks.
   */
  .plate {
    --ring: var(--plate-ring, transparent);

    position: absolute;
    inset-inline: var(--plate-start, 0) 0;
    display: block;
    padding-inline: 4px;
    box-shadow: inset 0 var(--ring-side) var(--ring), inset 3px 0 var(--ring),
      inset -3px 0 var(--ring);
  }

  .plate,
  .note-line {
    background: color-mix(in srgb, var(--panel) 88%, transparent);
    text-align: center;
    container-type: inline-size;
  }

  .note-line {
    position: absolute;
    padding-inline: 4px;
  }

  .top {
    --ring-side: 3px;

    top: 0;
    border-radius: 5px 5px 0 0;
  }

  .bottom {
    --ring-side: -3px;

    bottom: 0;
    border-radius: 0 0 5px 5px;
  }

  .name,
  .notes {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-size: 15px;
    font-weight: 700;
    line-height: 19px;
  }

  .dead {
    text-decoration: line-through;
  }

  /* A letter of this font is about half as wide as it is high. */
  .notes {
    color: var(--soft);
    font-size: clamp(8px, 100cqi / (var(--letters) * 0.5), 12px);
    line-height: 15px;
  }

  .notes span + span::before {
    content: ", ";
  }

  /* As wide as the picture, also below the sign that shortens the line with the name. */
  .part {
    display: flex;
    justify-content: center;
    height: 15px;
    margin-inline: calc(-4px - var(--plate-start, 0px)) -4px;
  }

  .label {
    height: 14px;
    padding-inline: 5px;
    border: 1px solid var(--ink);
    border-radius: 7px;
    background: var(--panel);
    font-size: 11.5px;
    line-height: 12px;
    white-space: nowrap;
  }

  .nominee,
  .both {
    background: var(--ink);
    color: var(--panel);
    font-weight: 700;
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
</style>
