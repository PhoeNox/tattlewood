<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { MediaMesh } from "../../media/mesh";
  import type { SeatId } from "../../table/game";
  import { theModerator, type PersonId } from "../../table/person";
  import type { PlayerAction } from "../../table/playerAction";
  import type { PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import type { SeenView } from "../../table/viewAt";
  import { awayFromTable } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import LanguageSwitch from "../LanguageSwitch.svelte";
  import type { SeatPlace } from "../table/circleLayout";
  import ConversationDrawers from "../table/ConversationDrawers.svelte";
  import DrawerSide, { type Drawer } from "../table/DrawerSide.svelte";
  import { drawerTexts } from "../table/drawerTexts";
  import NominationCentre from "../table/NominationCentre.svelte";
  import { OpenDrawers } from "../table/openDrawers.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import { phaseName } from "../table/phaseName";
  import RoleList from "../table/RoleList.svelte";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import TablePage from "../table/TablePage.svelte";
  import WinnerLine from "../table/WinnerLine.svelte";
  import { onNewcomer } from "../talk/onNewcomer.svelte";
  import { pageTalks } from "../talk/pageTalks.svelte";
  import TalkCover from "../talk/TalkCover.svelte";
  import HandButton from "./HandButton.svelte";
  import ModeratorAway from "./ModeratorAway.svelte";
  import ModeratorPanel from "./ModeratorPanel.svelte";
  import NotedRoleDialog from "./NotedRoleDialog.svelte";
  import NotesPanel from "./NotesPanel.svelte";
  import { notesPanelTexts } from "./notesPanelTexts";
  import OtherSeatPanel from "./OtherSeatPanel.svelte";
  import OwnSeatPanel from "./OwnSeatPanel.svelte";
  import { playerScreenTexts as texts } from "./playerScreenTexts";
  import { playerSeatLabels } from "./playerSeatLabels";
  import PlayerSnapshot from "./PlayerSnapshot.svelte";
  import SeatNoteDialog from "./SeatNoteDialog.svelte";
  import { seatNoteTexts } from "./seatNoteTexts";

  interface Props {
    view: SeenView;
    moderatorAway: boolean;
    clickCameTooLate: boolean;
    notes: PrivateNotes;
    mesh: MediaMesh;
    onnote: (change: NoteChange) => void;
    onact: (action: PlayerAction) => void;
  }

  const { view, moderatorAway, clickCameTooLate, notes, mesh, onnote, onact }: Props = $props();
  const page = pageTalks();
  const opened = new OpenDrawers();

  let selectedPerson = $state<PersonId>();
  /** Whose disc a Guess or the Bluff is being chosen for. */
  let notedSeatId = $state<SeatId>();
  /** Whose short notes the dialog is open for. */
  let shortNoteSeatId = $state<SeatId>();
  /** Short notes typed and not yet added, which stay while their dialog is closed. */
  let noteDrafts = $state<Partial<Record<SeatId, string>>>({});

  const ownSeat = $derived(view.seats.find((seat) => seat.id === view.ownSeat));
  const otherSeats = $derived(view.seats.filter((seat) => seat.id !== view.ownSeat));
  const selectedSeat = $derived(otherSeats.find((seat) => seat.id === selectedPerson));
  const isModeratorSelected = $derived(selectedPerson === theModerator);
  const notedSeat = $derived(view.seats.find((seat) => seat.id === notedSeatId));
  const shortNoteSeat = $derived(view.seats.find((seat) => seat.id === shortNoteSeatId));
  /** The own Seat while nobody else is selected. */
  const highlighted = $derived(
    isModeratorSelected ? theModerator : selectedSeat?.id ?? view.ownSeat,
  );
  const away = $derived(awayFromTable(page.talks));
  const isPhaseHeading = $derived(view.winner === undefined && view.nomination === undefined);
  const drawers = $derived.by((): Drawer[] => {
    const language = currentLanguage.value;
    const rolesDrawer = { id: "roles", title: drawerTexts.roles[language], content: roles };
    return [
      ...(view.roleSet ? [rolesDrawer] : []),
      { id: "notes", title: notesPanelTexts.notes[language], content: notesOnSeats },
      { id: "seat", title: drawerTexts.seat[language], content: selected },
    ];
  });

  function select(person: PersonId) {
    selectedPerson = person;
    opened.open("right", "seat");
  }

  function closeDialogs() {
    notedSeatId = undefined;
    shortNoteSeatId = undefined;
  }

  // either would hide who hears this Player now
  onNewcomer(closeDialogs);

  const gameNumber = $derived(view.gameNumber);

  // otherwise a dialog open as a game is cleared comes back by itself with the next Role Set
  $effect(() => {
    void gameNumber;
    closeDialogs();
    noteDrafts = {};
  });
</script>

{#snippet handButton()}
  {#if view.nomination && view.ownHand}
    <HandButton hand={view.ownHand} attempt={view.nomination.attempt} {onact} />
  {/if}
{/snippet}
<!-- while the Vote takes hands, because the dialog covers the button in the middle -->
{#snippet handInDialog()}
  {#if view.nomination?.state === "voting"}
    {@render handButton()}
  {/if}
{/snippet}
{#snippet roles()}
  {#if view.roleSet}
    <RoleList roleSet={view.roleSet} own={view.believedRole} />
  {/if}
{/snippet}
{#snippet notesOnSeats()}
  <NotesPanel seats={view.seats} {notes} />
{/snippet}
{#snippet selected()}
  {#if isModeratorSelected}
    <ModeratorPanel />
  {:else if selectedSeat}
    <OtherSeatPanel seat={selectedSeat} />
  {:else}
    <OwnSeatPanel playerName={ownSeat?.playerName ?? ""} isWaiting={!view.rolesShown} />
    {#if view.roleSet}
      <p class="soft">{texts.chooseDisc[currentLanguage.value]}</p>
    {/if}
    {#if otherSeats.length > 0}
      <p class="soft">{texts.chooseSeat[currentLanguage.value]}</p>
    {/if}
  {/if}
{/snippet}

<PhaseGround phase={view.phase} />
<TablePage {mesh}>
  {#snippet notices()}
    {#if moderatorAway}
      <ModeratorAway />
    {/if}
    {#if view.snapshot}
      <PlayerSnapshot snapshot={view.snapshot} />
    {/if}
  {/snippet}
  {#snippet menu()}
    <LanguageSwitch />
  {/snippet}
  <TableLayout>
    {#snippet left()}
      <ConversationDrawers {opened} chatRules={view.chatSettings} />
    {/snippet}
    {#snippet table()}
      <TalkCover {mesh}>
        <TableCircle
          seats={view.seats}
          ownSeat={view.ownSeat}
          {mesh}
          {away}
          pointer={view.nomination?.pointer?.at}
          timetable={view.nomination?.timetable}
          moderatorSelected={isModeratorSelected}
          onselectModerator={() => select(theModerator)}
        >
          {#snippet centre()}
            {#if view.phase && !isPhaseHeading}
              <p class="soft">{phaseName(view.phase, currentLanguage.value)}</p>
            {/if}
            {#if view.winner !== undefined}
              <WinnerLine teams={view.roleSet?.teams ?? []} winner={view.winner} />
            {:else if view.nomination}
              <NominationCentre nomination={view.nomination} seats={view.seats}>
                {@render handButton()}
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
          {#snippet seat(
            { id, playerName, alive, canVote }: PublicSeat, place: SeatPlace, pictureTitle?: string,
          )}
            {@const language = currentLanguage.value}
            <SeatToken
              {place}
              {pictureTitle}
              {playerName}
              life={alive ? "alive" : "dead"}
              {canVote}
              labels={playerSeatLabels(view, notes, id, language)}
              hand={view.nomination?.hands.includes(id)}
              away={away.has(id)}
              selected={id === highlighted}
              onselect={() => select(id)}
              ondisc={view.roleSet && (() => (notedSeatId = id))}
              tagging={{
                addName: seatNoteTexts.add[language](playerName),
                removeName: seatNoteTexts.remove[language],
                onopen: () => (shortNoteSeatId = id),
                onremove: (note: number) => onnote({ seat: id, removeNote: note }),
              }}
            />
          {/snippet}
        </TableCircle>
      </TalkCover>
    {/snippet}
    {#snippet right()}
      <DrawerSide side="right" {drawers} {opened} />
    {/snippet}
  </TableLayout>
</TablePage>
{#if view.roleSet && notedSeat}
  <NotedRoleDialog
    seat={notedSeat}
    {view}
    roleSet={view.roleSet}
    {notes}
    footer={handInDialog}
    {onnote}
    onclose={() => (notedSeatId = undefined)}
  />
{/if}
{#if shortNoteSeat}
  <SeatNoteDialog
    seat={shortNoteSeat}
    {notes}
    bind:draft={noteDrafts[shortNoteSeat.id]}
    footer={handInDialog}
    {onnote}
    onclose={() => (shortNoteSeatId = undefined)}
  />
{/if}

<style>
  p {
    font-size: clamp(15px, 5cqi, 18px);
  }
</style>
