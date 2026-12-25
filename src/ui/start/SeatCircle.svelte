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

  circle {
    fill: var(--raised);
    stroke: var(--line);
    stroke-width: 0.8;
  }

  .lit {
    fill: var(--ink);
    stroke: var(--ink);
  }
</style>
