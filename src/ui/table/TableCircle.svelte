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
  }

  const { seats, seat, centre }: Props = $props();

  /** A little above the middle, because names hang below their Seat. */
  function placeOf(index: number): string {
    const angle = ((-90 + (index * 360) / seats.length) * Math.PI) / 180;
    const left = 50 + 41 * Math.cos(angle);
    const top = 47 + 41 * Math.sin(angle);
    return `left: ${left}%; top: ${top}%`;
  }
</script>

<div class="table" style:--seats={Math.max(seats.length, 2)}>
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
