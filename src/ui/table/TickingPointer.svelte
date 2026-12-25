<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import { onPageTimeline } from "../../session/clock";
  import type { SeatId } from "../../table/game";
  import { goTime, pointerRoute, travelTime, type Timetable } from "../../table/timetable";
  import type { CircleLayout } from "./circleLayout";
  import { boxStyle } from "./placeStyle";
  import { pointerSwing } from "./pointerSwing";
  import { seatPlaceOf } from "./seatPlaceOf";

  interface Props {
    seats: readonly { readonly id: SeatId }[];
    layout: CircleLayout;
    /** One of the Seats. */
    at: SeatId;
    /** By the steady clock of this page. */
    timetable?: Timetable;
  }

  const { seats, layout, at, timetable }: Props = $props();

  const place = $derived(placeOf(at));

  function placeOf(seat: SeatId) {
    return seatPlaceOf(seat, seats, layout)!.pointer;
  }

  /**
   * One animation for the whole vote, tied to the timetable, so that no late timer and no opening
   * of the page in between moves it. Without it, the Pointer jumps with each new Seat.
   */
  function swinging(pointer: HTMLElement) {
    if (timetable === undefined || prefersReducedMotion.current) return;
    const places = pointerRoute(timetable, seats).map(placeOf);
    const swing = pointerSwing(places);
    const duration = travelTime(timetable);
    const animation = pointer.animate(swing, { duration, fill: "both" });
    const setsOutAt = goTime(timetable);
    animation.startTime = onPageTimeline(setsOutAt);
    return () => animation.cancel();
  }
</script>

<!-- A lantern, which hangs upright wherever it is. -->
<div class="pointer" aria-hidden="true" style={boxStyle(place)} {@attach swinging}>
  <svg viewBox="0 0 18 26">
    <path class="handle" d="M5.5 5.5a3.5 4.2 0 0 1 7 0" />
    <rect class="light" x="3" y="8" width="12" height="14" rx="2" />
    <path class="flame" d="M9 10.5c2.6 3.4 3 4.7 3 6a3 3 0 0 1-6 0c0-1.3.4-2.6 3-6z" />
    <path class="frame" d="M4 4.8h10l2.5 4h-15zM1.5 21h15v4h-15z" />
  </svg>
</div>

<style>
  /* As the Seats, which it lies over because it comes after them. */
  div {
    position: absolute;
    z-index: 1;
    filter: drop-shadow(0 0 3px var(--lantern)) drop-shadow(0 0 9px var(--lantern));
    pointer-events: none;
  }

  svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  .handle {
    fill: none;
    stroke: var(--lantern-frame);
    stroke-width: 1.8;
  }

  .frame {
    fill: var(--lantern-frame);
  }

  .light {
    fill: var(--lantern);
  }

  .flame {
    fill: #fff;
  }
</style>
