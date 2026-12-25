<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { MoveSeat } from "../../table/seats";
  import { stageOf } from "../../table/stage";
  import { ignoringRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { moderatorSeatMenuTexts as texts } from "./moderatorSeatMenuTexts";
  import SeatHandOver from "./SeatHandOver.svelte";
  import SeatIdentity from "./SeatIdentity.svelte";
  import SeatLastVote from "./SeatLastVote.svelte";
  import type { SeatMenuProps } from "./seatMenuProps";
  import SeatSnapshot from "./SeatSnapshot.svelte";
  import SeatVotes from "./SeatVotes.svelte";

  /** What is rarely needed of a Seat. */
  const { seat, game, connected, arrivals, onact, onhandover }: SeatMenuProps = $props();

  const stage = $derived(stageOf(game));

  const moveCounterclockwise = ignoringRepeats(() => move("counterclockwise"));
  const moveClockwise = ignoringRepeats(() => move("clockwise"));

  function move(direction: MoveSeat["direction"]) {
    onact({ type: "moveSeat", seat: seat.id, direction });
  }
</script>

{#if stage.kind !== "noGame"}
  <SeatIdentity
    {seat}
    rulebook={stage.rulebook}
    rolesShown={stage.kind === "running"}
    {onact}
  />
  <hr />
{/if}
{#if game.seats.length > 1}
  <button type="button" onclick={moveCounterclockwise}>
    {texts.moveCounterclockwise[currentLanguage.value]}
  </button>
  <button type="button" onclick={moveClockwise}>
    {texts.moveClockwise[currentLanguage.value]}
  </button>
  <hr />
{/if}
<SeatLastVote {seat} {game} {onact} />
<SeatVotes {seat} {game} {onact} />
<SeatSnapshot {seat} {onact} />
{#if !connected}
  <SeatHandOver {arrivals} {onhandover} />
{/if}
<hr />
<p class="soft">{texts.deleteAdvice[currentLanguage.value]}</p>
<button type="button" onclick={() => onact({ type: "deleteSeat", seat: seat.id })}>
  {texts.deleteSeat[currentLanguage.value]}
</button>
