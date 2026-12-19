<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { CameraPlace } from "./circleLayout";

  interface Props {
    place: CameraPlace;
    /** Whose Camera this is. */
    label: string;
  }

  const { place, label }: Props = $props();
</script>

<div
  class="camera"
  role="group"
  aria-label={label}
  style:left="{place.left}%"
  style:top="{place.top}%"
  style:width="{place.width}%"
></div>

<style>
  /* Outside the Seat, so that it is no part of the button. */
  .camera {
    position: absolute;
    aspect-ratio: 4 / 3;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--panel);
  }

  @media (prefers-reduced-motion: no-preference) {
    .camera {
      transition:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out,
        width 0.4s ease-in-out;
    }
  }
</style>
