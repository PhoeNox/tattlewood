<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { CameraPlace } from "./circleLayout";
  import { tableTexts as texts } from "./tableTexts";

  interface Props {
    place: CameraPlace;
    /** Whose Camera this is. */
    label: string;
    /** This person takes part, but has no direct connection with this browser. */
    disconnected: boolean;
  }

  const { place, label, disconnected }: Props = $props();
</script>

<div
  class="camera"
  role="group"
  aria-label={label}
  style:left="{place.left}%"
  style:top="{place.top}%"
  style:width="{place.width}%"
>
  {#if disconnected}
    <svg viewBox="0 0 24 24" role="img">
      <title>{texts.disconnected[currentLanguage.value]}</title>
      <path d="M9 15l-2 2a3.5 3.5 0 0 1-5-5l3-3M15 9l2-2a3.5 3.5 0 0 1 5 5l-3 3M4 4l16 16" />
    </svg>
  {/if}
</div>

<style>
  /* Outside the Seat, so that it is no part of the button. */
  .camera {
    position: absolute;
    display: grid;
    place-items: center;
    aspect-ratio: 4 / 3;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--panel);
  }

  svg {
    width: 40%;
    fill: none;
    stroke: var(--soft);
    stroke-width: 2;
    stroke-linecap: round;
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
