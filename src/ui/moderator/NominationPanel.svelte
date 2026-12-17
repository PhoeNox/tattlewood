<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { votesFor } from "../../table/changeVote";
  import type { Game, SeatId } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentNomination } from "../../table/nomination";
  import { nominationsToday, standing, todaysNominations } from "../../table/voteStanding";
  import { ignoringRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts } from "../table/nominationTexts";
  import { nominationPanelTexts as texts } from "./nominationPanelTexts";
  import type { Picking } from "./picking";
  import { rememberedVotePace } from "./votePaceSetting";

  interface Props {
    game: Game;
    picking: Picking | undefined;
    onpick: (picking: Picking | undefined) => void;
    onact: (action: ModeratorAction) => void;
  }

  const { game, picking, onpick, onact }: Props = $props();
  const headingId = $props.id();

  const language = $derived(currentLanguage.value);
  const current = $derived(currentNomination(game));
  const isOpen = $derived(current !== undefined && current.state !== "closed");
  const leading = $derived(standing(game));
  const counts = $derived(nominationsToday(game));
  const limits = $derived(game.rulebook?.voting.nominationsPerDay);
  const isPointerRunning = $derived(current?.state === "voting" && current.pointer !== undefined);
  let isAborted = $state(false);

  const startVote = ignoringRepeats(() => {
    isAborted = false;
    onact({ type: "startVote", pace: rememberedVotePace() });
  });
  const endPointer = ignoringRepeats(() => {
    isAborted = true;
    onact({ type: "abortVote" });
  });

  function playerName(seat: SeatId): string {
    return game.seats.find((other) => other.id === seat)?.playerName ?? "";
  }

  function countLine(counts: Readonly<Record<SeatId, number>>): string {
    const entries = Object.entries(counts).map(([seat, count]) => `${playerName(seat)} ${count}`);
    return entries.length === 0 ? texts.nobody[language] : entries.join(", ");
  }

  function enter() {
    isAborted = false;
    onpick({});
  }

  function cancel() {
    isAborted = false;
    onpick(undefined);
    if (isOpen) onact({ type: "cancelNomination" });
  }
</script>

<section aria-labelledby={headingId}>
  <h2 id={headingId}>{texts.nominations[language]}</h2>
  {#if picking !== undefined}
    <p>
      {picking.nominator === undefined
        ? texts.whoNominates[language]
        : texts.whomNominates[language](playerName(picking.nominator))}
      {texts.clickSeat[language]}
    </p>
  {/if}
  <div class="controls">
    {#if picking === undefined && current?.state === "entered"}
      <button type="button" class="main" onclick={startVote}>{texts.startVote[language]}</button>
    {:else if picking === undefined && isPointerRunning}
      <button type="button" class="main" onclick={endPointer}>{texts.endPointer[language]}</button>
    {:else if picking === undefined && current?.state === "voting"}
      <button type="button" class="main" onclick={() => onact({ type: "closeVote" })}>
        {texts.closeVote[language]}
      </button>
    {:else if picking === undefined}
      <button type="button" class="main" onclick={enter}>{texts.enter[language]}</button>
    {/if}
    {#if picking !== undefined || isOpen}
      <button type="button" onclick={cancel}>{texts.cancel[language]}</button>
    {/if}
  </div>
  {#if isPointerRunning}
    <p class="soft">{texts.pointerRuns[language]}</p>
  {:else if isAborted && current?.state === "entered"}
    <p>{texts.aborted[language]}</p>
  {/if}
  {#if isOpen}
    <p class="soft">{texts.changeVotes[language]}</p>
  {/if}
  {#if leading !== undefined}
    {@const votes = nominationTexts.votes[language](leading.votes)}
    {@const names = leading.leaders.map(playerName)}
    <p>
      <strong>
        {names.length > 1
          ? texts.tie[language](names.join(texts.and[language]), votes)
          : texts.leads[language](names[0], votes)}.
      </strong>
      {leading.needed === undefined
        ? nominationTexts.noMinimum[language]
        : nominationTexts.needed[language](leading.needed)}.
      {texts[leading.suffices ? "suffices" : "doesNotSuffice"][language]}
    </p>
  {/if}
  <ol>
    {#each todaysNominations(game) as nomination, index (index)}
      <li>
        {nominationTexts.nominates[language](
          playerName(nomination.nominator),
          playerName(nomination.nominee),
        )}:
        {nominationTexts.votes[language](votesFor(game, nomination))}
      </li>
    {/each}
  </ol>
  {#if limits !== undefined}
    <dl>
      <dt>{texts.nominated[language](limits.asNominator)}</dt>
      <dd>{countLine(counts.asNominator)}</dd>
      <dt>{texts.wereNominated[language](limits.asNominee)}</dt>
      <dd>{countLine(counts.asNominee)}</dd>
    </dl>
  {/if}
</section>

<style>
  section {
    display: grid;
    gap: 10px;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  ol {
    display: grid;
    gap: 4px;
    margin: 0;
    padding-left: 22px;
  }

  dl {
    display: grid;
    gap: 2px;
    margin: 0;
  }

  dt {
    color: var(--soft);
    font-size: 15px;
  }

  dd {
    margin: 0 0 6px;
  }
</style>
