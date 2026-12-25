<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import { onPageTimeline } from "../../session/clock";
  import type { SeatId } from "../../table/game";
  import { goTime, pointerRoute, travelTime, type Timetable } from "../../table/timetable";
  import { pointerSize, type CircleLayout } from "./circleLayout";
  import { pointStyle } from "./placeStyle";
  import { pointerSwing } from "./pointerSwing";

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
    const index = seats.findIndex(({ id }) => id === seat);
    return layout.seats[index].pointer;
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

<div
  class="pointer"
  aria-hidden="true"
  style={pointStyle(place)}
  style:width="{pointerSize.width}px"
  style:height="{pointerSize.height}px"
  style:rotate="{place.angle}deg"
  {@attach swinging}
></div>

<style>
  /* As the Seats, which it lies over because it comes after them. */
  div {
    position: absolute;
    z-index: 1;
    translate: -50% -50%;
    background: var(--due);
    clip-path: polygon(0 28%, 45% 28%, 45% 0, 100% 50%, 45% 100%, 45% 72%, 0 72%);
    pointer-events: none;
  }
</style>
