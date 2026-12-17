<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { leaveRoomTexts as texts } from "./leaveRoomTexts";

  const { onleave }: { onleave: () => void } = $props();

  let isConfirming = $state(false);

  /** The safe answer gets the focus, so that a stray Enter keeps the Room. */
  function focus(button: HTMLButtonElement) {
    button.focus();
  }
</script>

{#if isConfirming}
  <div class="confirm" role="group" aria-label={texts.leave[currentLanguage.value]}>
    <p>{texts.question[currentLanguage.value]}</p>
    <button type="button" {@attach focus} onclick={() => (isConfirming = false)}>
      {texts.stay[currentLanguage.value]}
    </button>
    <button type="button" class="main" onclick={onleave}>
      {texts.leaveForGood[currentLanguage.value]}
    </button>
  </div>
{:else}
  <button type="button" onclick={() => (isConfirming = true)}>
    {texts.leave[currentLanguage.value]}
  </button>
{/if}

<style>
  button {
    justify-self: start;
  }

  .confirm {
    display: grid;
    gap: 8px;
    padding: 12px;
    border: 1px solid var(--lantern);
    border-radius: 8px;
    overflow-wrap: anywhere;
  }
</style>
