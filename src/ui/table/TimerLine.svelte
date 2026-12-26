<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<!-- The time left, with its message unless it is to be left out, until it is over. -->
<script lang="ts">
  import { systemClock } from "../../shared/clock";
  import type { Timer } from "../../table/timer";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { timerTexts as texts } from "./timerTexts";

  interface Props {
    /** By the steady clock of this page. */
    timer: Timer;
    /** All of it in one line, in which a long message is cut off. */
    isOneLine?: boolean;
    isTimeOnly?: boolean;
    /** Only for the Moderator. */
    onstop?: () => void;
    /** Until its time is over, after which nothing is shown. */
    isRunning?: boolean;
  }

  let {
    timer, isOneLine = false, isTimeOnly = false, onstop, isRunning = $bindable(false),
  }: Props = $props();

  const language = $derived(currentLanguage.value);
  const { end, message } = $derived(timer);

  let secondsLeft = $state(0);
  const minutes = $derived(Math.floor(secondsLeft / 60));
  const seconds = $derived(String(secondsLeft % 60).padStart(2, "0"));

  $effect.pre(() => {
    let cancel = () => {};

    function showTime() {
      const left = Math.max(0, end - systemClock.steadyNow());
      secondsLeft = Math.ceil(left / 1000);
      isRunning = left > 0;
      if (left === 0) return;
      const untilNextSecond = left % 1000 || 1000;
      cancel = systemClock.after(Math.ceil(untilNextSecond), showTime);
    }

    showTime();
    return () => cancel();
  });
</script>

{#if isRunning}
  <div class:one-line={isOneLine}>
    <!-- the role keeps screen readers from announcing each second -->
    <span class="time" role="timer">{minutes}:{seconds}</span>
    {#if onstop}
      <button type="button" aria-label={texts.stopTimer[language]} onclick={onstop}>
        {texts.stop[language]}
      </button>
    {/if}
    {#if message !== "" && !isTimeOnly}
      <p title={isOneLine ? message : undefined}>{message}</p>
    {/if}
  </div>
{/if}

<style>
  div {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 2px 8px;
    min-width: 0;
    font-size: var(--told-size);
    line-height: var(--told-line-height, inherit);
  }

  .time {
    font-size: 1.6em;
    font-weight: 700;
    font-variant-numeric: lining-nums tabular-nums;
    line-height: 1;
  }

  button {
    padding: 1px 8px;
    font-size: 14px;
  }

  p {
    flex-basis: 100%;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }

  .one-line {
    flex-wrap: nowrap;
  }

  .one-line .time {
    font-size: 1em;
  }

  .one-line button {
    order: 1;
  }

  .one-line p {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
