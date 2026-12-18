<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  interface Props {
    label: string;
    question: string;
    /** The safe answer. */
    keep: string;
    confirm: string;
    onconfirm: () => void;
  }

  const { label, question, keep, confirm, onconfirm }: Props = $props();

  let isConfirming = $state(false);

  /** The safe answer gets the focus, so that a stray Enter gives nothing up. */
  function focus(button: HTMLButtonElement) {
    button.focus();
  }

  function confirmed() {
    isConfirming = false;
    onconfirm();
  }
</script>

{#if isConfirming}
  <div role="group" aria-label={label}>
    <p>{question}</p>
    <button type="button" {@attach focus} onclick={() => (isConfirming = false)}>{keep}</button>
    <button type="button" class="main" onclick={confirmed}>{confirm}</button>
  </div>
{:else}
  <button type="button" onclick={() => (isConfirming = true)}>{label}</button>
{/if}

<style>
  button {
    justify-self: start;
  }

  div {
    display: grid;
    gap: 8px;
    padding: 12px;
    border: 1px solid var(--lantern);
    border-radius: 8px;
    overflow-wrap: anywhere;
  }
</style>
