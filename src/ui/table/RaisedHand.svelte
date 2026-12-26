<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { boxStyle } from "./placeStyle";
  import type { HandPlace } from "./raisedHands";
  import SignMark from "./SignMark.svelte";

  interface Props {
    place: HandPlace;
    /** Its place among several raised hands. */
    number?: number;
  }

  const { place, number }: Props = $props();
</script>

<!-- Silent, because its meaning is told at the picture of the person. -->
<span class="hand" style={boxStyle(place)} style:--size="{place.width}px" aria-hidden="true">
  <span class="mark" style:rotate="{place.angle}deg">
    <SignMark shows="hand" />
    {#if number !== undefined}
      <span class="number" style:rotate="{-place.angle}deg">{number}</span>
    {/if}
  </span>
</span>

<style>
  .hand {
    position: absolute;
    z-index: 1;
    display: grid;
    place-content: center;
    color: var(--ink);
    filter: drop-shadow(0 0 1px #000c) drop-shadow(0 1px 2px #000a);
    transition: var(--movement);

    /* What lies beneath it takes the click. */
    pointer-events: none;
  }

  /* The hand keeps clear of the edges of its symbol, so that is larger than the room it fills. */
  .mark {
    position: relative;
    font-size: calc(var(--size) * 1.2);
    line-height: 1;
  }

  /* On the palm, and upright whichever way the fingers point. */
  .number {
    position: absolute;
    inset: 46% 27% 13% 24%;
    display: grid;
    place-content: center;
    color: var(--panel);
    font-family: var(--display);
    font-size: calc(var(--size) * 0.42);
    font-weight: 700;
    font-variant-numeric: lining-nums;
  }
</style>
