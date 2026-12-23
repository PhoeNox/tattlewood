<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { MediaMesh } from "../../media/mesh";
  import type { Game, Seat } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import type { MoveSeat } from "../../table/seats";
  import { stageOf } from "../../table/stage";
  import type { TalkAction } from "../../talk/talkAction";
  import type { TalksView } from "../../talk/talksView";
  import { ignoringRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import PersonTalk from "../talk/PersonTalk.svelte";
  import SeatIdentity from "./SeatIdentity.svelte";
  import SeatLastVote from "./SeatLastVote.svelte";
  import SeatLife from "./SeatLife.svelte";
  import SeatMarkers from "./SeatMarkers.svelte";
  import SeatSnapshot from "./SeatSnapshot.svelte";
  import { seatPanelTexts as texts } from "./seatPanelTexts";
  import SeatVotes from "./SeatVotes.svelte";

  interface Props {
    seat: Seat | undefined;
    game: Game;
    talks: TalksView;
    mesh: MediaMesh;
    connected: boolean;
    onact: (action: ModeratorAction) => void;
    ontalk: (action: TalkAction) => void;
  }

  const { seat, game, talks, mesh, connected, onact, ontalk }: Props = $props();

  const stage = $derived(stageOf(game));

  const moveCounterclockwise = ignoringRepeats(() => move("counterclockwise"));
  const moveClockwise = ignoringRepeats(() => move("clockwise"));

  function move(direction: MoveSeat["direction"]) {
    if (seat !== undefined) onact({ type: "moveSeat", seat: seat.id, direction });
  }
</script>

{#if seat === undefined}
  <p class="soft">{texts.chooseSeat[currentLanguage.value]}</p>
{:else}
  <section>
    <h2>{seat.playerName}</h2>
    <p class="soft">{texts[connected ? "connected" : "notConnected"][currentLanguage.value]}</p>
    <PersonTalk person={seat.id} seats={game.seats} {talks} {mesh} {ontalk} />
    <div class="moves">
      <button type="button" onclick={moveCounterclockwise}>
        {texts.moveCounterclockwise[currentLanguage.value]}
      </button>
      <button type="button" onclick={moveClockwise}>
        {texts.moveClockwise[currentLanguage.value]}
      </button>
    </div>
    <SeatLife {seat} {onact} />
    <SeatLastVote {seat} {game} {onact} />
    <SeatMarkers {seat} {game} {onact} />
    <SeatVotes {seat} {game} {onact} />
    {#if stage.kind !== "noGame"}
      <SeatIdentity
        {seat}
        rulebook={stage.rulebook}
        roleSet={stage.roleSet}
        rolesShown={stage.kind === "running"}
        {onact}
      />
    {/if}
    <SeatSnapshot {seat} {onact} />
    <p class="soft">{texts.deleteAdvice[currentLanguage.value]}</p>
    <button type="button" onclick={() => onact({ type: "deleteSeat", seat: seat.id })}>
      {texts.deleteSeat[currentLanguage.value]}
    </button>
  </section>
{/if}

<style>
  section {
    display: grid;
    gap: 12px;
    overflow-wrap: anywhere;
  }

  .moves {
    display: grid;
    gap: 8px;
  }

  section > button {
    justify-self: start;
  }
</style>
