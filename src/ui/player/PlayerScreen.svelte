<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Attachment } from "svelte/attachments";
  import { textIn } from "../../content/text";
  import type { MediaMesh } from "../../media/mesh";
  import type { SeatId } from "../../table/game";
  import type { PlayerAction } from "../../table/playerAction";
  import type { PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import { shownVote } from "../../table/shownVote";
  import type { SeenView } from "../../table/viewAt";
  import { awayFromTable } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import LanguageSwitch from "../LanguageSwitch.svelte";
  import type { SeatPlace } from "../table/circleLayout";
  import { drawerTexts } from "../table/drawerTexts";
  import NominationCentre from "../table/NominationCentre.svelte";
  import { nominationPart } from "../table/nominationPart";
  import { OpenDrawers } from "../table/openDrawers.svelte";
  import { OpenMenu } from "../table/openMenu.svelte";
  import PersonActions from "../table/PersonActions.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import { phaseName } from "../table/phaseName";
  import RoleList from "../table/RoleList.svelte";
  import SeatToken from "../table/SeatToken.svelte";
  import ShortcutList from "../table/ShortcutList.svelte";
  import { tellingKey } from "../table/shortcuts.svelte";
  import SideDrawers, { type Drawer } from "../table/SideDrawers.svelte";
  import StandingLine from "../table/StandingLine.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import TablePage from "../table/TablePage.svelte";
  import TalkAndChatDrawers from "../table/TalkAndChatDrawers.svelte";
  import WinnerLine from "../table/WinnerLine.svelte";
  import { onNewcomer } from "../talk/onNewcomer.svelte";
  import { pageTalks } from "../talk/pageTalks.svelte";
  import TalkCover from "../talk/TalkCover.svelte";
  import HandButton from "./HandButton.svelte";
  import ModeratorAway from "./ModeratorAway.svelte";
  import NotedRoleDialog from "./NotedRoleDialog.svelte";
  import NotesPanel from "./NotesPanel.svelte";
  import { notesPanelTexts } from "./notesPanelTexts";
  import OwnSeatHints from "./OwnSeatHints.svelte";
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
  const openMenu = new OpenMenu(() => view.seats);

  /** Whose disc a Guess or the Bluff is being chosen for. */
  let notedSeatId = $state<SeatId>();
  /** Whose short notes the dialog is open for. */
  let shortNoteSeatId = $state<SeatId>();
  /** Short notes typed and not yet added, which stay while their dialog is closed. */
  let noteDrafts = $state<Partial<Record<SeatId, string>>>({});
  /** The one in the middle of the table. */
  let handInMiddle: HTMLButtonElement | undefined;

  const keepHand: Attachment<HTMLButtonElement> = (button) => {
    handInMiddle = button;
    return () => (handInMiddle = undefined);
  };

  const notedSeat = $derived(view.seats.find((seat) => seat.id === notedSeatId));
  const shortNoteSeat = $derived(view.seats.find((seat) => seat.id === shortNoteSeatId));
  /** As the middle tells of it, which a winner takes over. */
  const openNomination = $derived.by(() => {
    const { nomination, winner } = view;
    return winner !== undefined || nomination?.state === "closed" ? undefined : nomination;
  });
  /** What is revealed at the end counts more than a Vote still open. */
  const shownOnDiscs = $derived(view.revealedRoles === undefined ? openNomination : undefined);
  const away = $derived(awayFromTable(page.talks));
  const drawers = $derived.by((): Drawer[] => {
    const language = currentLanguage.value;
    const rolesDrawer = {
      id: "roles" as const, title: drawerTexts.roles[language], content: roles,
    };
    return [
      ...(view.roleSet ? [rolesDrawer] : []),
      { id: "notes", title: notesPanelTexts.notes[language], content: notesOnSeats },
    ];
  });

  function closeDialogs() {
    notedSeatId = undefined;
    shortNoteSeatId = undefined;
  }

  // each would hide who hears this Player now
  onNewcomer(() => {
    openMenu.close();
    closeDialogs();
  });

  const gameNumber = $derived(view.gameNumber);

  // otherwise a dialog open as a game is cleared comes back by itself with the next Role Set
  $effect(() => {
    void gameNumber;
    closeDialogs();
    noteDrafts = {};
  });
</script>

{#snippet handButton(isInMiddle: boolean)}
  {#if view.nomination && view.ownHand}
    <HandButton
      hand={view.ownHand}
      attempt={view.nomination.attempt}
      {onact}
      {...isInMiddle ? tellingKey("hand", currentLanguage.value) : {}}
      {@attach isInMiddle && keepHand}
    />
  {/if}
{/snippet}
<!-- while the Vote takes hands, because the dialog covers the button in the middle -->
{#snippet handInDialog()}
  {#if view.nomination?.state === "voting"}
    {@render handButton(false)}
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

<PhaseGround phase={view.phase} />
<TablePage {mesh} ownHandButton={() => handInMiddle}>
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
    <ShortcutList />
  {/snippet}
  <TableLayout>
    {#snippet left()}
      <TalkAndChatDrawers {opened} chatRules={view.chatSettings} />
    {/snippet}
    {#snippet table()}
      <TalkCover {mesh}>
        <TableCircle
          seats={view.seats}
          ownSeat={view.ownSeat}
          {mesh}
          {away}
          nomination={openNomination}
          pointer={openNomination?.pointer?.at}
          timetable={openNomination?.timetable}
          {openMenu}
        >
          {#snippet menu()}
            {#if openMenu.person === view.ownSeat}
              <OwnSeatHints {view} />
            {:else if openMenu.person !== undefined}
              <PersonActions person={openMenu.person} />
            {/if}
          {/snippet}
          {#snippet centre()}
            {#if view.winner !== undefined}
              {#if view.phase}
                <p class="soft">{phaseName(view.phase, currentLanguage.value)}</p>
              {/if}
              <WinnerLine teams={view.roleSet?.teams ?? []} winner={view.winner} />
            {:else if view.phase && view.nomination}
              <NominationCentre
                nomination={view.nomination}
                phase={view.phase}
                seats={view.seats}
              >
                {@render handButton(true)}
                <p role="status">
                  {#if clickCameTooLate}{texts.clickCameTooLate[currentLanguage.value]}{/if}
                </p>
              </NominationCentre>
              {#if view.standing}
                <StandingLine standing={view.standing} />
              {/if}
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
              part={openNomination && nominationPart(openNomination, id)}
              hand={view.nomination?.hands.includes(id)}
              vote={shownOnDiscs && shownVote(shownOnDiscs, id)}
              away={away.has(id)}
              isMenuOpen={id === openMenu.person}
              onselect={() => openMenu.toggle(id)}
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
      <SideDrawers side="right" {drawers} {opened} />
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

  @container (height < 290px) {
    p {
      font-size: 15px;
      line-height: 1.25;
    }
  }
</style>
