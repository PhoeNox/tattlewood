<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import { playerNameAt, type SeatId } from "../../table/game";
  import type { PublicNomination } from "../../table/nominationView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts as texts } from "./nominationTexts";

  interface Props {
    nomination: PublicNomination;
    seats: readonly { readonly id: SeatId; readonly playerName: string }[];
    /** What a Player can do about the vote. */
    children?: Snippet;
  }

  const { nomination, seats, children }: Props = $props();

  const language = $derived(currentLanguage.value);
  const { needed, votes } = $derived(nomination);
  const count = $derived(needed === undefined
    ? { reached: texts.votes[language](votes), needed: texts.noMinimum[language] }
    : {
      reached: texts.votesOfNeeded[language](votes, needed),
      needed: texts.needed[language](needed),
    });
  const countdown = $derived(nomination.pointer?.countdown);
  const pointerAt = $derived(nomination.pointer?.at);
  const pointedName = $derived(pointerAt && playerNameAt(seats, pointerAt));
</script>

<div>
  {#if nomination.state === "entered"}
    {#if needed === undefined}
      <p class="soft">{count.needed}</p>
    {:else}
      <h2>{count.needed}</h2>
    {/if}
  {:else}
    <h2>
      {#if countdown !== undefined}
        <span class="countdown">{countdown === "go" ? texts.go[language] : countdown}</span>
      {:else}
        {count.reached}
      {/if}
    </h2>
    <p class="soft needed">{count.needed}</p>
  {/if}
  <p>{texts.nominates[language](nomination.nominatorName, nomination.nomineeName)}</p>
  {#if nomination.state !== "voting"}
    <p>{texts[nomination.state][language]}</p>
  {/if}
  <p class="pointer-name" role="status" aria-label={texts.pointer[language]}>
    {#if pointedName !== undefined}
      <strong>{texts.pointerAt[language](pointedName)}</strong>
    {/if}
  </p>
</div>
{@render children?.()}

<style>
  div {
    display: grid;
    gap: 4px;
  }

  /* as high as the count that follows, so that the button for the hand stays where it is */
  .countdown {
    display: block;
    font-size: 2em;
    font-variant-numeric: lining-nums;
    line-height: 0.55;
    translate: 0 -0.12em;
  }

  p {
    font-size: clamp(15px, 5cqi, 18px);
    overflow-wrap: anywhere;
  }

  /* In a low middle, what a Player can do about the vote matters more than large words. */
  @container (height < 250px) {
    div {
      display: flex;
      flex-wrap: wrap;
      place-content: center;
      align-items: baseline;
      gap: 0 10px;
    }

    p {
      font-size: 15px;
    }

    p:not(.needed) {
      flex-basis: 100%;
    }

    /* The Pointer itself shows it. */
    .pointer-name {
      position: absolute;
      clip-path: inset(50%);
    }
  }
</style>
