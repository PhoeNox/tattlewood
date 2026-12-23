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
  const pointerAt = $derived(nomination.pointer?.at);
  /** Nobody for the moment after the Seat pointed at is deleted. */
  const pointedName = $derived(pointerAt && playerNameAt(seats, pointerAt));
</script>

<div>
  {#if nomination.state === "entered"}
    {#if nomination.needed === undefined}
      <p class="soft">{texts.noMinimum[language]}</p>
    {:else}
      <h2>{texts.needed[language](nomination.needed)}</h2>
    {/if}
  {:else if nomination.needed === undefined}
    <h2>{texts.votes[language](nomination.votes)}</h2>
    <p class="soft">{texts.noMinimum[language]}</p>
  {:else}
    <h2>{texts.votesOfNeeded[language](nomination.votes, nomination.needed)}</h2>
    <p class="soft">{texts.needed[language](nomination.needed)}</p>
  {/if}
  <p>{texts.nominates[language](nomination.nominatorName, nomination.nomineeName)}</p>
  {#if nomination.state !== "voting"}
    <p>{texts[nomination.state][language]}</p>
  {/if}
  <p role="status" aria-label={texts.pointer[language]}>
    {#if pointedName !== undefined}
      <strong>{texts.pointerAt[language](pointedName)}</strong>
    {:else if nomination.pointer !== undefined && pointerAt === undefined}
      {texts.pointerStarts[language](nomination.nomineeName)}
    {/if}
  </p>
</div>
{@render children?.()}

<style>
  div {
    display: grid;
    gap: 4px;
  }

  p {
    font-size: clamp(14px, 2.5cqi, 18px);
    overflow-wrap: anywhere;
  }
</style>
