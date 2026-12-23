<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SymbolCorner } from "./circleLayout";
  import type { FrameMedia } from "./frameMedia";
  import { tableTexts as texts } from "./tableTexts";

  interface Props extends FrameMedia {
    /** Whose Camera this is. */
    label: string;
    symbolCorner: SymbolCorner;
    /** This person is away from the table. */
    away?: boolean;
  }

  const {
    label, symbolCorner, away = false, disconnected, connecting = false, microphoneOff, speaking,
    picture, mirrored, unseen,
  }: Props = $props();

  /** Setting the same picture again would load it anew and leave the frame blank meanwhile. */
  function show(video: HTMLVideoElement) {
    if (video.srcObject !== picture) {
      video.srcObject = picture ?? null;
    }
  }
</script>

<div class="camera" class:speaking class:away role="group" aria-label={label}>
  {#if picture}
    <video class:mirrored autoplay muted playsinline {@attach show}></video>
  {/if}
  {#if unseen}
    <p role="status" title={texts.unseenAtNightExplained[currentLanguage.value]}>
      {texts.unseenAtNight[currentLanguage.value]}
    </p>
  {/if}
  {#if connecting}
    <p role="status">{texts.connecting[currentLanguage.value]}</p>
  {/if}
  {#if speaking}
    <span class="lit">{texts.speaking[currentLanguage.value]}</span>
  {/if}
  {#if disconnected}
    <svg class="disconnected" viewBox="0 0 24 24" role="img">
      <title>{texts.disconnected[currentLanguage.value]}</title>
      <path d="M9 15l-2 2a3.5 3.5 0 0 1-5-5l3-3M15 9l2-2a3.5 3.5 0 0 1 5 5l-3 3M4 4l16 16" />
    </svg>
  {/if}
  {#if microphoneOff}
    <svg class="microphone-off {symbolCorner}" viewBox="0 0 24 24" role="img">
      <title>{texts.microphoneOff[currentLanguage.value]}</title>
      <path
        d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z
          M6 11a6 6 0 0 0 12 0M12 17v4M4 4l16 16"
      />
    </svg>
  {/if}
</div>

<style>
  /* As wide as whatever it stands in. */
  .camera {
    position: relative;

    /* what lies over the frame covers its symbols as well */
    isolation: isolate;
    display: grid;
    place-items: center;
    aspect-ratio: 4 / 3;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--panel);
    overflow: hidden;
    container-type: inline-size;
  }

  .away {
    opacity: 0.5;
  }

  /* Told in words to assistive technology only; the ring tells everyone else. */
  .lit {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /*
   * A ring over the picture, light and dark in turn, so that it stands out of any picture and
   * ground.
   */
  .speaking {
    border-color: var(--speaking);
  }

  .speaking::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 3px solid var(--speaking);
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px var(--speaking-rim);
    pointer-events: none;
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
    z-index: 1;
  }

  /* Clear of the ring of a lit frame. */
  .top {
    top: 5px;
  }

  .bottom {
    bottom: 5px;
  }

  .left {
    left: 5px;
  }

  .right {
    right: 5px;
  }
</style>
