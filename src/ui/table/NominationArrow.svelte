<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { widthOfArrowHead, type CircleLayout, type SeatPlace } from "./circleLayout";
  import { arrowPath, arrowRoute } from "./nominationArrow";

  interface Props {
    layout: CircleLayout;
    /** Of the Seat that nominates. */
    from: SeatPlace;
    /** Of the nominated one. */
    to: SeatPlace;
  }

  const { layout, from, to }: Props = $props();

  const route = $derived(arrowRoute(layout, from, to));
  const path = $derived(arrowPath(route.points));
  /** Nearer to the Seat than the line. */
  const point = 2.5;
  const head = $derived(
    `M${point} 0L${-route.headLength} ${-widthOfArrowHead / 2}v${widthOfArrowHead}z`,
  );
  const { left, top, angle } = $derived(route.tip);
</script>

<!-- The labels at both Seats and the middle tell the same in words. -->
<svg class="nomination-arrow" aria-hidden="true">
  <path class="ground" d={path} />
  <path class="line" d={path} />
  <circle cx={from.arrowStart.left} cy={from.arrowStart.top} r="3.5" />
  <path class="head" d={head} transform="translate({left} {top}) rotate({angle})" />
</svg>

<style>
  /* Beneath all that stands at the table, and never in the way of a click. */
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: var(--ink);
    pointer-events: none;
  }

  .ground,
  .line {
    fill: none;
    stroke-linecap: round;
  }

  .ground {
    stroke: color-mix(in srgb, var(--panel) 60%, transparent);
    stroke-width: 6;
  }

  .line {
    stroke: var(--ink);
    stroke-width: 2.5;
  }
</style>
