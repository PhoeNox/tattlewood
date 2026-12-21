<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { OwnMedia } from "../../media/mesh";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { mediaControlsTexts as texts } from "./mediaControlsTexts";

  interface Props {
    own: OwnMedia;
    onturncamera: (on: boolean) => void;
  }

  const { own, onturncamera }: Props = $props();

  let cameraButton: HTMLButtonElement;
  const isOn = $derived(own.camera === "on" || own.camera === "starting");
  const problem = $derived(
    own.camera === "off" || own.camera === "on" || own.camera === "starting"
      ? undefined
      : own.camera,
  );
  const action = $derived(
    texts[isOn ? "turnCameraOff" : "turnCameraOn"][currentLanguage.value],
  );

  /** Turning it off forgets the problem; the focus would otherwise be lost with the message. */
  function dismiss() {
    onturncamera(false);
    cameraButton.focus();
  }
</script>

<div class="controls">
  <button
    bind:this={cameraButton}
    type="button"
    class="device"
    class:on={isOn}
    class:starting={own.camera === "starting"}
    aria-label={action}
    title={action}
    disabled={!own.takesPart}
    onclick={() => onturncamera(!isOn)}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 7h11v10H3zM14 11l7-4v10l-7-4" />
      {#if !isOn}
        <path d="M3 3l18 18" />
      {/if}
    </svg>
  </button>
  {#if problem !== undefined}
    <div class="problem" role="alert">
      <p>{texts[problem][currentLanguage.value]}</p>
      <button type="button" onclick={dismiss}>{texts.dismiss[currentLanguage.value]}</button>
    </div>
  {/if}
</div>

<style>
  .device {
    display: grid;
    place-items: center;
    height: 100%;
    padding: 5px 10px;
  }

  .on {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--ground);
  }

  .starting {
    opacity: 0.6;
  }

  svg {
    width: 22px;
    fill: none;
    stroke: currentcolor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .problem {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    display: grid;
    justify-items: start;
    gap: 10px;
    width: 258px;
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-left: 3px solid var(--lantern);
    background: var(--raised);
  }
</style>
