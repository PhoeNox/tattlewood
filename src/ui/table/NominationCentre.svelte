<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import { playerNameAt, type SeatId } from "../../table/game";
  import type { PublicNomination } from "../../table/nominationView";
  import type { Phase } from "../../table/phase";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts as texts } from "./nominationTexts";
  import { phaseName } from "./phaseName";

  interface Props {
    nomination: PublicNomination;
    seats: readonly { readonly id: SeatId; readonly playerName: string }[];
    phase: Phase;
    /** The last attempt at its vote, which only the Moderator is told. */
    isAborted?: boolean;
    /** In one line, beside the phase. */
    timer?: Snippet;
    /** What matters more than the nomination, whose own headline is then plain text. */
    headline?: Snippet;
    /** What a Player can do about the vote. */
    children?: Snippet;
  }

  const {
    nomination, seats, phase, isAborted = false, timer, headline, children,
  }: Props = $props();

  const language = $derived(currentLanguage.value);
  const { needed, votes, state } = $derived(nomination);
  const neededText = $derived(
    needed === undefined ? texts.noMinimum[language] : texts.needed[language](needed),
  );
  const count = $derived(needed === undefined
    ? texts.votes[language](votes)
    : texts.votesOfNeeded[language](votes, needed));
  const countdown = $derived(nomination.pointer?.countdown);
  const level = $derived(headline ? "p" : "h2");
  const pointerAt = $derived(nomination.pointer?.at);
  const pointedName = $derived(pointerAt && playerNameAt(seats, pointerAt));
</script>

<div class="told">
  <div class="phase">
    <p class="soft">{phaseName(phase, language)}</p>
    {@render timer?.()}
  </div>
  {@render headline?.()}
  {#if state !== "entered"}
    <svelte:element this={level} class="short">
      {#if countdown !== undefined}
        <span class="countdown">{countdown === "go" ? texts.go[language] : countdown}</span>
      {:else}
        {count}
      {/if}
    </svelte:element>
  {:else if needed !== undefined}
    <svelte:element this={level} class="short">{neededText}</svelte:element>
  {/if}
  {#if state === "voting" || (state === "entered" && needed === undefined)}
    <p class="soft short">{neededText}</p>
  {/if}
  {#if state !== "voting"}
    <p class="short">{texts[isAborted && state === "entered" ? "aborted" : state][language]}</p>
  {/if}
  <p>{texts.nominates[language](nomination.nominatorName, nomination.nomineeName)}</p>
  <p class="pointer-name" role="status" aria-label={texts.pointer[language]}>
    {#if pointedName !== undefined}
      <strong>{texts.pointerAt[language](pointedName)}</strong>
    {/if}
  </p>
</div>
{@render children?.()}

<style>
  .told {
    display: grid;
    gap: 4px;
  }

  /*
   * One line with or without a Timer, so that the button for the hand stays where it is when that
   * comes or is over.
   */
  .phase {
    display: flex;
    flex-basis: 100%;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-width: 0;
  }

  .phase p {
    flex-shrink: 0;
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
    font-size: var(--told-size);
    line-height: var(--told-line-height, inherit);
    overflow-wrap: anywhere;
  }

  /* In a low middle, what can be done about the vote matters more than large words. */
  :global(.low) .told {
    --headline-size: clamp(22px, 8.5cqi, 40px);

    display: flex;
    flex-wrap: wrap;
    place-content: center;
    align-items: baseline;
    gap: 0 10px;
  }

  :global(.low) .told > p:not(.short) {
    flex-basis: 100%;
  }

  /* The Pointer itself shows it. */
  :global(.low) .pointer-name {
    position: absolute;
    clip-path: inset(50%);
  }
</style>
