<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts" generics="TableSeat extends { readonly id: SeatId }">
  import type { Snippet } from "svelte";
  import type { SeatId } from "../../table/game";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { tableTexts as texts } from "./tableTexts";

  interface Props {
    /** Clockwise from the top. */
    seats: readonly TableSeat[];
    seat: Snippet<[TableSeat]>;
    centre: Snippet;
    /** The Seat the pointer of a vote in turn points at. */
    pointer?: SeatId;
  }

  const { seats, seat, centre, pointer }: Props = $props();

  const pointerIndex = $derived(seats.findIndex((other) => other.id === pointer));

  /** A little above the middle, because names hang below their Seat. */
  function placeOf(index: number): string {
    const angle = ((-90 + (index * 360) / seats.length) * Math.PI) / 180;
    const left = 50 + 41 * Math.cos(angle);
    const top = 47 + 41 * Math.sin(angle);
    const outward = Math.cos(angle) > 0 ? 1 : -1;
    return `left: ${left}%; top: ${top}%; --outward: ${outward}; ${roomOf(angle)}`;
  }

  /**
   * Where more fits next to a Seat without touching a neighbour or its own name, as a place and a
   * shift for something set there. At the sides of the circle the neighbours stand above and below,
   * so the room lies towards the centre and grows towards the middle line; at the top and bottom it
   * lies above the disc, leaning away from the nearer neighbour.
   */
  function roomOf(angle: number): string {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const inward = cos > 0 ? -1 : 1;
    if (Math.abs(sin) < 0.6) {
      const grow = Math.abs(sin) < 0.25 ? -50 : sin < 0 ? 0 : -100;
      return `--room-left: calc(50% + ${inward} * (50% + 4px));`
        + ` --room-top: calc(var(--disc-size) / 2);`
        + ` --room-shift: ${-50 + inward * 50}% ${grow}%`;
    }
    const lean = Math.abs(cos) <= 0.3 ? 0 : sin > 0 ? inward : -inward;
    return `--room-left: calc(50% - ${lean} * var(--disc-size) / 2); --room-top: -6px;`
      + ` --room-shift: ${-50 + lean * 50}% -100%`;
  }
</script>

<div class="table" style:--seats={Math.max(seats.length, 2)}>
  {#if pointerIndex >= 0}
    <div
      class="pointer"
      aria-hidden="true"
      style:rotate="{-90 + (pointerIndex * 360) / seats.length}deg"
    ></div>
  {/if}
  <div class="centre">{@render centre()}</div>
  <ol aria-label={texts.seats[currentLanguage.value]}>
    {#each seats as tableSeat, index (tableSeat.id)}
      <li style={placeOf(index)}>{@render seat(tableSeat)}</li>
    {/each}
  </ol>
</div>

<style>
  .table {
    --chord: calc(82cqi * sin(180deg / var(--seats)));
    --disc-size: min(13cqi, 0.44 * var(--chord));

    position: relative;
    width: min(100%, 100vh - 80px);
    aspect-ratio: 1;
    container-type: inline-size;
  }

  .centre {
    position: absolute;
    inset: 30%;
    display: grid;
    place-content: center;
    gap: 6px;
    text-align: center;
  }

  .centre :global(h2) {
    font-size: clamp(22px, 6cqi, 40px);
  }

  /* From the edge of the centre towards the Seat, so that it covers neither text nor disc. */
  .pointer {
    position: absolute;
    top: 47%;
    left: 50%;
    width: 31%;
    height: 16px;
    margin-top: -8px;
    transform-origin: 0 50%;
    pointer-events: none;
  }

  .pointer::after {
    content: "";
    position: absolute;
    right: 0;
    width: 40%;
    height: 100%;
    background: var(--lantern);
    clip-path: polygon(0 30%, 75% 30%, 75% 0, 100% 50%, 75% 100%, 75% 70%, 0 70%);
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    position: absolute;
    width: min(17cqi, 0.98 * var(--chord));
    translate: -50% calc(-0.5 * var(--disc-size));
  }

  @media (prefers-reduced-motion: no-preference) {
    li {
      transition:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out;
    }
  }
</style>
