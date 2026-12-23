<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { MediaMesh } from "../../media/mesh";
  import type { PlayerAction } from "../../table/playerAction";
  import type { PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import type { SeenView } from "../../table/viewAt";
  import type { TalkAction } from "../../talk/talkAction";
  import { theModerator, type PersonId } from "../../talk/talks";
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
  import TalkCover from "../talk/TalkCover.svelte";
  import TalkList from "../talk/TalkList.svelte";
  import HandButton from "./HandButton.svelte";
  import ModeratorAway from "./ModeratorAway.svelte";
  import ModeratorPanel from "./ModeratorPanel.svelte";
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

  let selectedPerson = $state<PersonId>();

  const ownSeat = $derived(view.seats.find((seat) => seat.id === view.ownSeat));
  const selectedSeat = $derived(
    view.seats.find((seat) => seat.id === selectedPerson && seat.id !== view.ownSeat),
  );
  const isModeratorSelected = $derived(selectedPerson === theModerator);
  /** The own Seat while nobody else is selected. */
  const highlighted = $derived(
    isModeratorSelected ? theModerator : selectedSeat?.id ?? view.ownSeat,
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
        <PlayerSnapshot snapshot={view.snapshot} talkId={talks.ownTalk?.id} />
      {/if}
      {#if isModeratorSelected}
        <ModeratorPanel seats={view.seats} {talks} {mesh} {ontalk} />
      {:else if view.seats.length > 1}
        <SeatNotes
          seat={selectedSeat}
          seats={view.seats}
          roleSet={view.roleSet}
          {notes}
          {talks}
          {mesh}
          {onnote}
          {ontalk}
        />
      {/if}
    {/snippet}
    {#snippet table()}
      <TalkCover {talks} ownPerson={view.ownSeat} seats={view.seats} {mesh} {ontalk}>
        <TableCircle
          seats={view.seats}
          ownSeat={view.ownSeat}
          {mesh}
          {away}
          pointer={view.nomination?.pointer?.at}
          timetable={view.nomination?.timetable}
          moderatorSelected={isModeratorSelected}
          onselectModerator={() => (selectedPerson = theModerator)}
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
              selected={id === highlighted}
              onselect={() => (selectedPerson = id)}
            />
          {/snippet}
        </TableCircle>
      </TalkCover>
    {/snippet}
    {#snippet right()}
      <TalkList ownPerson={view.ownSeat} seats={view.seats} {talks} {mesh} {ontalk} />
      {#if view.roleSet}
        <RoleList roleSet={view.roleSet} />
      {/if}
    {/snippet}
  </TableLayout>
</div>

<style>
  p {
    font-size: clamp(14px, 2.5cqi, 18px);
  }
</style>
