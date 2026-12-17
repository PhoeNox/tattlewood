<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { SeatId } from "../../table/game";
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
  const nominator = $derived(playerName(nomination.nominator));
  const nominee = $derived(playerName(nomination.nominee));

  function playerName(seat: SeatId): string {
    return seats.find((other) => other.id === seat)?.playerName ?? "";
  }
</script>

<div>
  {#if nomination.needed === undefined}
    <h2>{texts.votes[language](nomination.votes)}</h2>
    <p class="soft">{texts.noMinimum[language]}</p>
  {:else}
    <h2>{texts.votesOfNeeded[language](nomination.votes, nomination.needed)}</h2>
    <p class="soft">{texts.needed[language](nomination.needed)}</p>
  {/if}
  <p>{texts.nominates[language](nominator, nominee)}</p>
  {#if nomination.state !== "voting"}
    <p>{texts[nomination.state][language]}</p>
  {/if}
  <p role="status" aria-label={texts.pointer[language]}>
    {#if nomination.pointer?.at !== undefined}
      <strong>{texts.pointerAt[language](playerName(nomination.pointer.at))}</strong>
    {:else if nomination.pointer !== undefined}
      {texts.pointerStarts[language](nominee)}
    {/if}
  </p>
</div>
{@render children?.()}

<style>
  div {
    display: grid;
    gap: 4px;
  }

  h2 {
    font-size: clamp(22px, 6cqi, 40px);
  }

  p {
    font-size: clamp(14px, 2.5cqi, 18px);
    overflow-wrap: anywhere;
  }
</style>
