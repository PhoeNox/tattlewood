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
    /** As far as it is known. */
    microphoneOff: boolean;
    /** Without one the frame is empty. */
    picture?: MediaStream;
    /** As people know themselves from a mirror. */
    mirrored: boolean;
    /** Only the owner is told, and only while the Camera is on but nobody sees it. */
    unseen: boolean;
  }

  const { place, label, disconnected, microphoneOff, picture, mirrored, unseen }: Props = $props();

  /** Setting the same picture again would load it anew and leave the frame blank meanwhile. */
  function show(video: HTMLVideoElement) {
    if (video.srcObject !== picture) {
      video.srcObject = picture ?? null;
    }
  }
</script>

<div
  class="camera"
  role="group"
  aria-label={label}
  style:left="{place.left}%"
  style:top="{place.top}%"
  style:width="{place.width}%"
>
  {#if picture}
    <video class:mirrored autoplay muted playsinline {@attach show}></video>
  {/if}
  {#if unseen}
    <p role="status" title={texts.unseenAtNightExplained[currentLanguage.value]}>
      {texts.unseenAtNight[currentLanguage.value]}
    </p>
  {/if}
  {#if disconnected}
    <svg class="disconnected" viewBox="0 0 24 24" role="img">
      <title>{texts.disconnected[currentLanguage.value]}</title>
      <path d="M9 15l-2 2a3.5 3.5 0 0 1-5-5l3-3M15 9l2-2a3.5 3.5 0 0 1 5 5l-3 3M4 4l16 16" />
    </svg>
  {/if}
  {#if microphoneOff}
    <svg class="microphone-off {place.symbolCorner}" viewBox="0 0 24 24" role="img">
      <title>{texts.microphoneOff[currentLanguage.value]}</title>
      <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M4 4l16 16" />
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
    overflow: hidden;
    container-type: inline-size;
  }

  p {
    z-index: 1;
    margin: 0;
    padding: 4px;
    font-size: clamp(10px, 14cqi, 14px);
    line-height: 1.2;
    text-align: center;
    color: var(--soft);
  }

  video {
    position: absolute;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .mirrored {
    transform: scaleX(-1);
  }

  svg {
    fill: none;
    stroke-width: 2;
    stroke-linecap: round;
  }

  .disconnected {
    width: 40%;
    stroke: var(--soft);
  }

  /* On a ground of its own, so that it can be told from any picture. */
  .microphone-off {
    position: absolute;
    width: clamp(15px, 20cqi, 24px);
    padding: 1px;
    border-radius: 4px;
    background: var(--panel);
    stroke: var(--ink);
  }

  .top {
    top: 2px;
  }

  .bottom {
    bottom: 2px;
  }

  .left {
    left: 2px;
  }

  .right {
    right: 2px;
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
