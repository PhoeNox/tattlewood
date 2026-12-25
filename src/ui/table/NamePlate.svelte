<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { SeatPlace } from "./circleLayout";

  interface Props {
    name: string;
    /** The edge of the picture along which it lies. */
    at: SeatPlace["nameAt"];
    isDead?: boolean;
    notes?: readonly string[];
  }

  const { name, at, isDead = false, notes = [] }: Props = $props();
</script>

<span class="plate {at}">
  <span class="name" class:dead={isDead} title={name}>{name}</span>
  {#if notes.length > 0}
    <span class="notes" title={notes.join(", ")}>
      {#each notes as note (note)}
        <span>{note}</span>
      {/each}
    </span>
  {/if}
</span>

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
    background: color-mix(in srgb, var(--panel) 88%, transparent);
    box-shadow: inset 0 var(--ring-side) var(--ring), inset 3px 0 var(--ring),
      inset -3px 0 var(--ring);
    text-align: center;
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

  .notes {
    color: var(--soft);
    font-size: 12px;
    line-height: 15px;
  }

  .notes span + span::before {
    content: ", ";
  }
</style>
