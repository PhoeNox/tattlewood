<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import TableDialog from "../table/TableDialog.svelte";
  import { timerDialogTexts as texts } from "./timerDialogTexts";
  import {
    longestTimer, longestTimerMessage, shortestTimer, type TimerSetting,
  } from "./timerSetting";

  interface Props {
    /** What is entered, to be kept by whoever may close the dialog. */
    draft: TimerSetting;
    onstart: (timer: TimerSetting) => void;
    onclose: () => void;
  }

  let { draft = $bindable(), onstart, onclose }: Props = $props();
  const id = $props.id();

  const language = $derived(currentLanguage.value);
  const usualMinutes = [3, 5, 10];

  function start(event: SubmitEvent) {
    event.preventDefault();
    const message = draft.message.trim();
    onstart({ ...draft, message });
    onclose();
  }
</script>

<TableDialog title={texts.title[language]} {onclose}>
  <form onsubmit={start}>
    <div class="minutes">
      <label for="{id}-minutes">{texts.minutes[language]}</label>
      {#each usualMinutes as minutes (minutes)}
        <button
          type="button"
          class="choice"
          aria-pressed={draft.minutes === minutes}
          onclick={() => (draft = { ...draft, minutes })}
        >
          {minutes}
        </button>
      {/each}
      <!-- so that Enter starts what is suggested -->
      <!-- svelte-ignore a11y_autofocus -->
      <input
        id="{id}-minutes"
        type="number"
        required
        autofocus
        min={shortestTimer}
        max={longestTimer}
        step="1"
        bind:value={() => draft.minutes, (minutes) => (draft = { ...draft, minutes })}
      />
    </div>
    <label for="{id}-message">{texts.message[language]}</label>
    <input
      id="{id}-message"
      type="text"
      maxlength={longestTimerMessage}
      bind:value={() => draft.message, (message) => (draft = { ...draft, message })}
    />
    <p class="soft">{texts.advice[language]}</p>
    <button>{texts.start[language]}</button>
  </form>
</TableDialog>

<style>
  form {
    display: grid;
    justify-items: start;
    gap: 4px;
  }

  .minutes {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }

  .minutes input {
    width: 5em;
  }

  label {
    color: var(--soft);
    font-size: 15px;
  }

  p {
    margin: 4px 0 8px;
  }
</style>
