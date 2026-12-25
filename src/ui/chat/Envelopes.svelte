<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import type { Envelope } from "../../chat/chats";
  import { playerNameAt, type SeatId } from "../../table/game";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { CircleLayout } from "../table/circleLayout";
  import { pointStyle } from "../table/placeStyle";
  import { seatPlaceOf } from "../table/seatPlaceOf";
  import type { Point } from "../table/tableGeometry";
  import { chatTexts as texts } from "./chatTexts";
  import { pageChats } from "./pageChats.svelte";

  interface Props {
    /** Clockwise from the top. */
    seats: readonly { readonly id: SeatId; readonly playerName: string }[];
    layout: CircleLayout;
  }

  const { seats, layout }: Props = $props();
  const page = pageChats();

  /** How long one flies, or else stands at both Seats. */
  const SHOWN_MS = 1_500;
  /** In pixels, so that it can still be told from a dot at a small picture. */
  const SMALLEST_WIDTH = 16;

  /** Where an Envelope sets out or arrives. */
  interface Stop extends Point {
    readonly playerName: string;
  }

  let shown = $state<{ readonly key: number; readonly from: Stop; readonly to: Stop }[]>([]);
  let count = 0;

  $effect(() => page.onEnvelope(show));

  function show({ from, to }: Envelope) {
    count += 1;
    const key = count;
    shown.push({ key, from: stopAt(from), to: stopAt(to) });
    setTimeout(() => (shown = shown.filter((other) => other.key !== key)), SHOWN_MS);
  }

  function stopAt(seat: SeatId): Stop {
    const playerName = playerNameAt(seats, seat)!;
    return { playerName, ...seatPlaceOf(seat, seats, layout)!.envelope };
  }

  function positionOf({ left, top }: Stop) {
    return { left: `${left}px`, top: `${top}px` };
  }

  function flying(from: Stop, to: Stop) {
    return (envelope: Element) => {
      const route = [positionOf(from), positionOf(to)];
      const animation = envelope.animate(
        route, { duration: SHOWN_MS, easing: "ease-in-out", fill: "both" },
      );
      return () => animation.cancel();
    };
  }
</script>

{#snippet drawnEnvelope(stop: Stop, flight?: (envelope: Element) => () => void)}
  <svg
    viewBox="0 0 30 20"
    style={pointStyle(stop)}
    style:width="{Math.max(SMALLEST_WIDTH, layout.envelopeWidth)}px"
    {@attach flight}
  >
    <rect x="1" y="1" width="28" height="18" rx="2" />
    <path d="M2 2l13 10L28 2" />
  </svg>
{/snippet}

{#each shown as { key, from, to } (key)}
  {@const label = texts.envelope[currentLanguage.value](from.playerName, to.playerName)}
  <div role="img" aria-label={label}>
    {#if prefersReducedMotion.current}
      {@render drawnEnvelope(from)}
      {@render drawnEnvelope(to)}
    {:else}
      {@render drawnEnvelope(from, flying(from, to))}
    {/if}
  </div>
{/each}

<style>
  /* Over the whole table, which the positions of the Envelopes are measured against. */
  div {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  svg {
    position: absolute;
    translate: -50% -50%;
    fill: var(--ink);
    stroke: var(--panel);
    stroke-width: 2;
    stroke-linejoin: round;
  }
</style>
