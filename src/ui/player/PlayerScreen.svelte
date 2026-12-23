<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { MediaMesh } from "../../media/mesh";
  import type { SeatId } from "../../table/game";
  import type { PlayerAction } from "../../table/playerAction";
  import type { PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import type { SeenView } from "../../table/viewAt";
  import type { TalkAction } from "../../talk/talkAction";
  import { awayFromTable, type TalksView } from "../../talk/talksView";
  import { droppingDoubleClicks } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatSpace } from "../table/circleLayout";
  import NominationCentre from "../table/NominationCentre.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import { phaseName } from "../table/phaseName";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import WinnerLine from "../table/WinnerLine.svelte";
  import TalkList from "../talk/TalkList.svelte";
  import TalkOverlay from "../talk/TalkOverlay.svelte";
  import HandButton from "./HandButton.svelte";
  import ModeratorAway from "./ModeratorAway.svelte";
  import OwnRole from "./OwnRole.svelte";
  import OwnSeatPanel from "./OwnSeatPanel.svelte";
  import { playerScreenTexts as texts } from "./playerScreenTexts";
  import { playerSeatLabels } from "./playerSeatLabels";
  import PlayerSnapshot from "./PlayerSnapshot.svelte";
  import RoleList from "./RoleList.svelte";
  import SeatNotes from "./SeatNotes.svelte";

  interface Props {
    view: SeenView;
    moderatorAway: boolean;
    clickCameTooLate: boolean;
    notes: PrivateNotes;
    mesh: MediaMesh;
    talks: TalksView;
    onnote: (change: NoteChange) => void;
    onact: (action: PlayerAction) => void;
    ontalk: (action: TalkAction) => void;
  }

  const {
    view, moderatorAway, clickCameTooLate, notes, mesh, talks, onnote, onact, ontalk,
  }: Props = $props();

  let selectedSeatId = $state<SeatId>();

  const ownSeat = $derived(view.seats.find((seat) => seat.id === view.ownSeat));
  const selectedSeat = $derived(
    view.seats.find((seat) => seat.id === selectedSeatId && seat.id !== view.ownSeat),
  );
  const away = $derived(awayFromTable(talks));
</script>

<PhaseGround phase={view.phase} />
<div {@attach droppingDoubleClicks}>
  <TableLayout>
    {#snippet left()}
      {#if moderatorAway}
        <ModeratorAway />
      {/if}
      {#if view.roleSet && view.rolesShown}
        <OwnRole
          roleSet={view.roleSet}
          believedRole={view.believedRole}
          believedTeam={view.believedTeam}
        />
      {:else}
        <OwnSeatPanel playerName={ownSeat?.playerName ?? ""} />
      {/if}
      {#if view.snapshot}
        <PlayerSnapshot snapshot={view.snapshot} />
      {/if}
      {#if view.seats.length > 1}
        <SeatNotes
          seat={selectedSeat}
          seats={view.seats}
          roleSet={view.roleSet}
          {notes}
          {talks}
          {onnote}
          {ontalk}
        />
      {/if}
    {/snippet}
    {#snippet table()}
      <div class="table" inert={talks.ownTalk !== undefined}>
        <TableCircle
          seats={view.seats}
          ownSeat={view.ownSeat}
          {mesh}
          {away}
          pointer={view.nomination?.pointer?.at}
          timetable={view.nomination?.timetable}
        >
          {#snippet centre()}
            {#if view.winner !== undefined}
              <WinnerLine teams={view.roleSet?.teams ?? []} winner={view.winner} />
            {:else if view.nomination}
              <NominationCentre nomination={view.nomination} seats={view.seats}>
                {#if view.ownHand}
                  <HandButton hand={view.ownHand} attempt={view.nomination.attempt} {onact} />
                {/if}
                <p role="status">
                  {#if clickCameTooLate}{texts.clickCameTooLate[currentLanguage.value]}{/if}
                </p>
              </NominationCentre>
            {:else if view.phase}
              <h2>{phaseName(view.phase, currentLanguage.value)}</h2>
            {:else if !view.rolesShown}
              <h2>{texts.waitingForGame[currentLanguage.value]}</h2>
            {/if}
            {#if view.roleSet && view.nomination === undefined}
              <p>{textIn(view.roleSet.name, currentLanguage.value)}</p>
            {/if}
          {/snippet}
          {#snippet seat({ id, playerName, alive, canVote }: PublicSeat, space: SeatSpace)}
            <SeatToken
              {space}
              {playerName}
              life={alive ? "alive" : "dead"}
              {canVote}
              labels={playerSeatLabels(view, notes, id, currentLanguage.value)}
              hand={view.nomination?.hands.includes(id)}
              away={away.has(id)}
              selected={id === (selectedSeat?.id ?? view.ownSeat)}
              onselect={() => (selectedSeatId = id)}
            />
          {/snippet}
        </TableCircle>
      </div>
      {#if talks.ownTalk}
        <TalkOverlay
          talk={talks.ownTalk}
          {talks}
          ownPerson={view.ownSeat}
          seats={view.seats}
          {mesh}
          {ontalk}
        />
      {/if}
    {/snippet}
    {#snippet right()}
      <TalkList ownPerson={view.ownSeat} seats={view.seats} {talks} {ontalk} />
      {#if view.roleSet}
        <RoleList roleSet={view.roleSet} />
      {/if}
    {/snippet}
  </TableLayout>
</div>

<style>
  /* The circle itself takes its place in the layout. */
  .table {
    display: contents;
  }

  p {
    font-size: clamp(14px, 2.5cqi, 18px);
  }
</style>
