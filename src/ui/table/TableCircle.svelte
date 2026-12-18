<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts" generics="TableSeat extends { readonly id: SeatId }">
  import type { Snippet } from "svelte";
  import type { SeatId } from "../../table/game";
  import { currentLanguage } from "../currentLanguage.svelte";
  import {
    centreInset, circleCentre, pointerLength, seatPlace, type SeatSpace,
  } from "./circleLayout";
  import { tableTexts as texts } from "./tableTexts";

  interface Props {
    /** Clockwise from the top. */
    seats: readonly TableSeat[];
    seat: Snippet<[TableSeat, SeatSpace]>;
    centre: Snippet;
    /** The Seat the pointer of a vote in turn points at. */
    pointer?: SeatId;
  }

  const { seats, seat, centre, pointer }: Props = $props();

  const pointerIndex = $derived(seats.findIndex((other) => other.id === pointer));
</script>

<div class="table">
  {#if pointerIndex >= 0}
    <div
      class="pointer"
      aria-hidden="true"
      style:left="{circleCentre.left}%"
      style:top="{circleCentre.top}%"
      style:width="{pointerLength}%"
      style:rotate="{seatPlace(pointerIndex, seats.length).angle}deg"
    ></div>
  {/if}
  <div class="centre" style:inset="{centreInset}%">{@render centre()}</div>
  <ol aria-label={texts.seats[currentLanguage.value]}>
    {#each seats as tableSeat, index (tableSeat.id)}
      {@const { left, top, space } = seatPlace(index, seats.length)}
      <li
        style:left="{left}%"
        style:top="{top}%"
        style:width="{space.width}cqi"
        style:translate="-50% {-space.discSize / 2}cqi"
      >
        {@render seat(tableSeat, space)}
      </li>
    {/each}
  </ol>
</div>

<style>
  .table {
    position: relative;
    width: min(100%, 100vh - 80px);
    aspect-ratio: 1;
    container-type: inline-size;
  }

  .centre {
    position: absolute;
    display: grid;
    place-content: center;
    gap: 6px;
    text-align: center;
  }

  .centre :global(h2) {
    font-size: clamp(22px, 6cqi, 40px);
  }

  /* Only its outer end is drawn, so that it covers neither text nor disc. */
  .pointer {
    position: absolute;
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
  }

  @media (prefers-reduced-motion: no-preference) {
    li {
      transition:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out;
    }
  }
</style>
