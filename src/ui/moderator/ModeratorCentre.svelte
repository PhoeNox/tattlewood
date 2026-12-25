<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { RoleId } from "../../content/roles";
  import { textIn } from "../../content/text";
  import type { TableAction } from "../../session/moderatorSession";
  import type { Readable } from "../../session/readable";
  import type { Arrival, ArrivalId } from "../../session/seatLinks";
  import { playerNameAt, type Game } from "../../table/game";
  import { todaysNominations, type VoteAttempt } from "../../table/nomination";
  import type { PublicNomination } from "../../table/nominationView";
  import { stageOf } from "../../table/stage";
  import { standing } from "../../table/voteStanding";
  import { currentLanguage } from "../currentLanguage.svelte";
  import NominationCentre from "../table/NominationCentre.svelte";
  import { phaseName } from "../table/phaseName";
  import StandingLine from "../table/StandingLine.svelte";
  import WinnerLine from "../table/WinnerLine.svelte";
  import ArrivalList from "./ArrivalList.svelte";
  import InvitationPanel from "./InvitationPanel.svelte";
  import { moderatorCentreTexts as texts } from "./moderatorCentreTexts";
  import NextStep from "./NextStep.svelte";
  import type { NominationEntry } from "./nominationEntry.svelte";
  import { pickingQuestionTexts as questionTexts } from "./pickingQuestionTexts";

  interface Props {
    game: Game;
    nomination: PublicNomination | undefined;
    entry: NominationEntry;
    /** To be dealt. */
    chosenRoles: readonly RoleId[];
    invitation: string;
    /** Unless they are told elsewhere. */
    arrivals: Readable<readonly Arrival[]> | undefined;
    onadmit: (arrival: ArrivalId) => void;
    onact: (action: TableAction) => void;
    onchoosegame: () => void;
  }

  const {
    game, nomination, entry, chosenRoles, invitation, arrivals, onadmit, onact, onchoosegame,
  }: Props = $props();

  const language = $derived(currentLanguage.value);
  const stage = $derived(stageOf(game));
  const phase = $derived(stage.kind === "running" ? stage.phase : undefined);
  const hasWinner = $derived(stage.kind !== "noGame" && game.winner !== undefined);
  /** After the winner only what is still under way counts. */
  const told = $derived(hasWinner && nomination?.state === "closed" ? undefined : nomination);
  const { nominator } = $derived(entry);
  const question = $derived.by(() => {
    if (nominator === undefined) return undefined;
    const name = playerNameAt(game.seats, nominator) ?? "";
    return questionTexts.whomNominates[language](name);
  });
  const leading = $derived.by(() => {
    // the closed votes count, whatever the time
    const today = todaysNominations(game, Infinity);
    return standing(today);
  });

  /** Ends with the next attempt, be it at this nomination or at another one. */
  let abortedBefore = $state<VoteAttempt>();
  const isAborted = $derived(abortedBefore === game.voteAttempt);

  function act(action: TableAction) {
    onact(action);
    if (action.type === "abortVote") abortedBefore = game.voteAttempt;
  }
</script>

{#snippet waiting(listed: Readable<readonly Arrival[]>)}
  <ArrivalList arrivals={listed} {onadmit} />
{/snippet}

{#snippet choosingGame(className?: "due")}
  <button type="button" class={className} onclick={onchoosegame}>
    {texts.chooseGame[language]}
  </button>
{/snippet}

{#snippet winner()}
  {#if stage.kind !== "noGame" && game.winner !== undefined}
    <WinnerLine teams={stage.rulebook.teams} winner={game.winner} />
  {/if}
{/snippet}

{#if arrivals && $arrivals?.length}
  <!-- first, so that nobody waits unseen -->
  <div class="waiting">{@render waiting(arrivals)}</div>
{/if}
{#if phase && question === undefined && told !== undefined}
  <NominationCentre
    nomination={told}
    {phase}
    {isAborted}
    seats={game.seats}
    headline={hasWinner ? winner : undefined}
  />
{:else if hasWinner}
  {#if phase}
    <p class="soft">{phaseName(phase, language)}</p>
  {/if}
  {@render winner()}
  {#if question !== undefined}
    <p>{question}</p>
  {/if}
{:else if phase && question !== undefined}
  <p class="soft">{phaseName(phase, language)}</p>
  <h2 class="question">{question}</h2>
{:else if phase}
  <h2>{phaseName(phase, language)}</h2>
{:else if game.seats.length === 0}
  <h2>{texts.noSeats[language]}</h2>
{:else}
  <h2>{texts.seatCount[language](game.seats.length)}</h2>
{/if}
{#if question !== undefined}
  <p class="soft">{questionTexts.clickSeat[language]}</p>
{:else if stage.kind !== "noGame" && nomination === undefined}
  <p>{textIn(stage.roleSet.name, language)}</p>
{/if}
{#if stage.kind !== "noGame"}
  <!-- before the standing, so that it is seen without scrolling -->
  <NextStep
    {game}
    {nomination}
    {chosenRoles}
    onact={act}
    oncancelpicking={question === undefined ? undefined : entry.cancel}
  />
{/if}
{#if leading && question === undefined}
  <StandingLine standing={leading} />
{/if}
{#if stage.kind !== "running"}
  {#if stage.kind === "noGame"}
    {@render choosingGame("due")}
  {/if}
  <div class="gathering">
    {#if stage.kind !== "noGame"}
      {@render choosingGame()}
    {/if}
    <InvitationPanel {invitation} />
    {#if arrivals && $arrivals?.length === 0}
      {@render waiting(arrivals)}
    {/if}
  </div>
{/if}

<style>
  p {
    font-size: clamp(15px, 5cqi, 18px);
  }

  @container (height < 290px) {
    p {
      font-size: 15px;
      line-height: 1.25;
    }

    .waiting ~ h2,
    .question {
      --headline-size: 24px;
    }
  }

  .gathering {
    display: grid;
    gap: 14px;
    margin-top: 6px;
    padding: 3px;
    font-size: 16px;
  }

  .gathering :global(h2) {
    font-size: clamp(20px, 6cqi, 30px);
  }
</style>
