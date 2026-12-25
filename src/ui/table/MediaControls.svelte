<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { deviceTexts, mediaControlsTexts as texts } from "./mediaControlsTexts";
  import { ariaKey, keyName, pageShortcuts } from "./shortcuts.svelte";
  import { shortcutTexts } from "./shortcutTexts";

  interface Props {
    mesh: MediaMesh;
    /** Stands beside the buttons. */
    children?: Snippet;
  }

  const { mesh, children }: Props = $props();
  const { own } = $derived(mesh);

  type Device = keyof typeof deviceTexts;

  const symbols: Record<Device, string> = {
    microphone: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4",
    camera: "M3 7h11v10H3zM14 11l7-4v10l-7-4",
  };
  const buttons: Partial<Record<Device, HTMLButtonElement>> = $state({});
  const shortcuts = pageShortcuts();
  const devices = $derived([
    controlOf("microphone", mesh.turnMicrophone),
    controlOf("camera", mesh.turnCamera),
  ]);

  function controlOf(device: Device, onturn: (on: boolean) => void) {
    const state = $own[device];
    const isOn = state === "on" || state === "starting";
    const problem = isOn || state === "off" ? undefined : state;
    return { device, state, isOn, problem, onturn };
  }

  $effect(() => shortcuts.offer(() => [{
    id: "microphone",
    label: shortcutTexts.microphone[currentLanguage.value],
    button: () => buttons.microphone,
  }]));

  /** Turning it off forgets the problem; the focus would otherwise be lost with the message. */
  function dismiss(device: Device, onturn: (on: boolean) => void) {
    onturn(false);
    buttons[device]?.focus();
  }
</script>

<div class="controls">
  {#each devices as { device, state, isOn, onturn } (device)}
    {@const action = deviceTexts[device][isOn ? "turnOff" : "turnOn"][currentLanguage.value]}
    <button
      bind:this={buttons[device]}
      type="button"
      class="device"
      class:on={isOn}
      class:starting={state === "starting"}
      aria-label={action}
      aria-keyshortcuts={device === "microphone" ? ariaKey("microphone") : undefined}
      title={device === "microphone"
        ? `${action} (${keyName("microphone", currentLanguage.value)})`
        : action}
      disabled={!$own.takesPart}
      onclick={() => onturn(!isOn)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={symbols[device]} />
        {#if !isOn}
          <path d="M3 3l18 18" />
        {/if}
      </svg>
    </button>
  {/each}
  {@render children?.()}
</div>
{#if $own.replaced}
  <p class="notice" role="status">{texts.replaced[currentLanguage.value]}</p>
{/if}
{#each devices as { device, problem, onturn } (device)}
  {#if problem !== undefined}
    <div class="notice" role="alert">
      <p>{deviceTexts[device][problem][currentLanguage.value]}</p>
      <button type="button" onclick={() => dismiss(device, onturn)}>
        {texts.dismiss[currentLanguage.value]}
      </button>
    </div>
  {/if}
{/each}

<style>
  /* In the corner of the header, which holds what is told here in a row with its other notices. */
  .controls {
    position: absolute;
    top: 12px;
    right: 12px;
    display: flex;
    gap: 8px;
  }

  .device {
    display: grid;
    place-items: center;
    padding: 5px 10px;
  }

  .on {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--panel);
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

  .notice {
    max-width: 640px;
  }
</style>
