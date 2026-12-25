<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { FrameMedia } from "./frameMedia";
  import { tableTexts as texts } from "./tableTexts";

  interface Props extends FrameMedia {
    /** Whose Camera this is. */
    label: string;
    /** The edge along which the sign for a microphone that is off stands. */
    symbolAt?: "top" | "bottom";
  }

  const {
    label, symbolAt = "bottom", picture, mirrored, away, disconnected, connecting, microphoneOff,
    speaking, unseen,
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
  {#if away}
    <svg class="in-talk" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 5h11v8H9l-4 3v-3H4zM18 9h2v8h-1v3l-4-3h-5" />
    </svg>
  {/if}
  {#if disconnected}
    <svg class="disconnected" viewBox="0 0 24 24" role="img">
      <title>{texts.disconnected[currentLanguage.value]}</title>
      <path d="M9 15l-2 2a3.5 3.5 0 0 1-5-5l3-3M15 9l2-2a3.5 3.5 0 0 1 5 5l-3 3M4 4l16 16" />
    </svg>
  {/if}
  {#if microphoneOff}
    <svg class="microphone-off {symbolAt}" viewBox="0 0 24 24" role="img">
      <title>{texts.microphoneOff[currentLanguage.value]}</title>
      <path
        d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z
          M6 11a6 6 0 0 0 12 0M12 17v4M4 4l16 16"
      />
    </svg>
  {/if}
</div>

<style>
  /*
   * As wide as whatever it stands in. The message and the symbols are in the middle of what is not
   * covered there.
   */
  .camera {
    position: relative;

    /* what lies over the frame covers its symbols as well */
    isolation: isolate;
    display: grid;
    grid-auto-flow: var(--symbol-flow, row);
    grid-auto-rows: minmax(0, 1fr);
    grid-auto-columns: minmax(0, 1fr);
    place-items: center;
    padding: var(--covered, 0);
    aspect-ratio: 4 / 3;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--raised);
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
    padding: 0 4px;
    font-size: clamp(9px, 11cqi, 14px);
    line-height: 1;
    text-align: center;
    color: var(--soft);
  }

  video {
    position: absolute;
    inset: 0;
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

  .in-talk,
  .disconnected {
    width: max(40%, min(100%, 20px));
    max-height: 100%;
    stroke: var(--soft);
  }

  /* On a ground of its own, so that it can be told from any picture. */
  .microphone-off {
    position: absolute;
    left: 2px;
    width: 18px;
    padding: 1px;
    border-radius: 4px;
    background: var(--panel);
    stroke: var(--ink);
    z-index: 1;
  }

  .top {
    top: 1px;
  }

  .bottom {
    bottom: var(--sign-from-bottom, 1px);
  }
</style>
