<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  const seats = 11;
  const litSeat = 2;
</script>

<svg viewBox="-50 -50 100 100" aria-hidden="true">
  {#each { length: seats }, seat (seat)}
    <circle
      class:lit={seat === litSeat}
      cy="-43"
      r="5.5"
      transform="rotate({(seat * 360) / seats})"
    />
  {/each}
</svg>

<style>
  svg {
    position: absolute;
    inset: 0;
  }

  /* As at the table: discs of wood, and the lantern at one of them. */
  circle {
    fill: var(--disc);
    stroke: var(--disc-edge);
    stroke-width: 0.8;
  }

  .lit {
    stroke: var(--lantern);
    stroke-width: 1.6;
    filter: drop-shadow(0 0 3px var(--lantern));
  }
</style>
