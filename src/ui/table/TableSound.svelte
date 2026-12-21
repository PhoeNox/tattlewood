<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { OtherMedia } from "../../media/mesh";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { tableSoundTexts as texts } from "./tableSoundTexts";

  const { others }: { others: readonly OtherMedia[] } = $props();

  let voices: HTMLDivElement;
  let isBlocked = $state(false);

  /** Setting the same sound again would interrupt it. */
  function hear(audio: HTMLAudioElement, sound: MediaStream) {
    if (audio.srcObject !== sound) {
      audio.srcObject = sound;
      void play(audio);
    }
  }

  /** Browsers play sound only on a page that was clicked before, so not always after a reload. */
  async function play(audio: HTMLAudioElement) {
    try {
      await audio.play();
    } catch (error) {
      const reason = error instanceof DOMException ? error.name : "";
      if (reason === "NotAllowedError") {
        isBlocked = true;
      } else if (reason !== "AbortError") {
        throw error;
      }
    }
  }

  function turnOn() {
    isBlocked = false;
    voices.querySelectorAll("audio").forEach((audio) => void play(audio));
  }
</script>

<div bind:this={voices} hidden>
  {#each others as { presence, sound } (presence.id)}
    {#if sound}
      <audio {@attach (audio: HTMLAudioElement) => hear(audio, sound)}></audio>
    {/if}
  {/each}
</div>
{#if isBlocked}
  <div class="blocked-sound" role="alert">
    <button
      type="button"
      class="main"
      title={texts.blocked[currentLanguage.value]}
      onclick={turnOn}
    >
      {texts.turnOn[currentLanguage.value]}
    </button>
  </div>
{/if}
