<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { Readable } from "../../session/readable";
  import type { Arrival, ArrivalId } from "../../session/seatLinks";
  import type { Game } from "../../table/game";
  import type { PublicNomination } from "../../table/nominationView";
  import { stageOf } from "../../table/stage";
  import { currentLanguage } from "../currentLanguage.svelte";
  import NominationCentre from "../table/NominationCentre.svelte";
  import { phaseName } from "../table/phaseName";
  import WinnerLine from "../table/WinnerLine.svelte";
  import ArrivalList from "./ArrivalList.svelte";
  import InvitationPanel from "./InvitationPanel.svelte";
  import { moderatorCentreTexts as texts } from "./moderatorCentreTexts";
  import type { Picking } from "./nominationEntry.svelte";
  import PickingQuestion from "./PickingQuestion.svelte";

  interface Props {
    game: Game;
    nomination: PublicNomination | undefined;
    /** While a nomination is entered. */
    picking: Picking | undefined;
    invitation: string;
    /** Unless they are told elsewhere. */
    arrivals: Readable<readonly Arrival[]> | undefined;
    onadmit: (arrival: ArrivalId) => void;
    onchoosegame: () => void;
  }

  const {
    game, nomination, picking, invitation, arrivals, onadmit, onchoosegame,
  }: Props = $props();

  const stage = $derived(stageOf(game));
  const phase = $derived(stage.kind === "running" ? stage.phase : undefined);
  const isPhaseHeading = $derived(
    game.winner === undefined && picking === undefined && nomination === undefined,
  );
</script>

{#snippet waiting(listed: Readable<readonly Arrival[]>)}
  <ArrivalList arrivals={listed} {onadmit} />
{/snippet}

{#if phase && !isPhaseHeading}
  <p class="soft">{phaseName(phase, currentLanguage.value)}</p>
{/if}
{#if stage.kind !== "noGame" && game.winner !== undefined}
  <WinnerLine teams={stage.rulebook.teams} winner={game.winner} />
{:else if picking !== undefined}
  <h2><PickingQuestion {picking} seats={game.seats} /></h2>
{:else if nomination !== undefined}
  <NominationCentre {nomination} seats={game.seats} />
{:else if phase}
  <h2>{phaseName(phase, currentLanguage.value)}</h2>
{:else if game.seats.length === 0}
  <h2>{texts.noSeats[currentLanguage.value]}</h2>
{:else}
  <h2>{texts.seatCount[currentLanguage.value](game.seats.length)}</h2>
{/if}
{#if stage.kind !== "noGame" && nomination === undefined && picking === undefined}
  <p>{textIn(stage.roleSet.name, currentLanguage.value)}</p>
{/if}
{#if stage.kind !== "running"}
  <button type="button" class:due={stage.kind === "noGame"} onclick={onchoosegame}>
    {texts.chooseGame[currentLanguage.value]}
  </button>
  <!-- Whoever waits comes first, so that they are seen without scrolling. -->
  <div class="gathering">
    {#if arrivals && $arrivals?.length}
      {@render waiting(arrivals)}
    {/if}
    <InvitationPanel {invitation} />
    {#if arrivals && $arrivals?.length === 0}
      {@render waiting(arrivals)}
    {/if}
  </div>
{/if}

<style>
  p {
    font-size: clamp(14px, 2.5cqi, 18px);
  }

  /* Between the Seats along the top and the bottom edge, below what stands above it here. */
  .gathering {
    display: grid;
    gap: 14px;
    max-height: calc(54cqi - 120px);
    margin-top: 6px;
    padding: 3px;
    font-size: 16px;
    overflow-y: auto;
    scrollbar-width: thin;
  }

  .gathering :global(h2) {
    font-size: clamp(20px, 2.8cqi, 30px);
  }

  /* what to do with it goes without saying where there is no room to say it */
  @container (width < 900px) {
    .gathering :global(.advice) {
      display: none;
    }
  }
</style>
