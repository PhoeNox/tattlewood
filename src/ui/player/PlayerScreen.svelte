<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Attachment } from "svelte/attachments";
  import { textIn } from "../../content/text";
  import type { MediaMesh } from "../../media/mesh";
  import type { SeatId } from "../../table/game";
  import { areHandsVotes } from "../../table/nomination";
  import type { PlayerAction } from "../../table/playerAction";
  import type { PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import type { SeenView } from "../../table/viewAt";
  import { awayFromTable } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import LanguageSwitch from "../LanguageSwitch.svelte";
  import { drawerTexts } from "../table/drawerTexts";
  import HandButton from "../table/HandButton.svelte";
  import { keepInReach } from "../table/keptInReach";
  import NominationCentre from "../table/NominationCentre.svelte";
  import { OpenAtSeats } from "../table/openAtSeats.svelte";
  import { OpenDrawers } from "../table/openDrawers.svelte";
  import PersonActions from "../table/PersonActions.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import { phaseName } from "../table/phaseName";
  import RoleList from "../table/RoleList.svelte";
  import type { SeatClicks } from "../table/seatClicks";
  import ShortcutList from "../table/ShortcutList.svelte";
  import { tellingKey } from "../table/shortcuts.svelte";
  import SideDrawers, { type Drawer } from "../table/SideDrawers.svelte";
  import StandingLine from "../table/StandingLine.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import TablePage from "../table/TablePage.svelte";
  import TalkAndChatDrawers from "../table/TalkAndChatDrawers.svelte";
  import TimerLine from "../table/TimerLine.svelte";
  import WinnerLine from "../table/WinnerLine.svelte";
  import { pageTalks } from "../talk/pageTalks.svelte";
  import TalkCover from "../talk/TalkCover.svelte";
  import ModeratorAway from "./ModeratorAway.svelte";
  import NotedRoleDialog from "./NotedRoleDialog.svelte";
  import NotesPanel from "./NotesPanel.svelte";
  import { notesPanelTexts } from "./notesPanelTexts";
  import OwnSeatHints from "./OwnSeatHints.svelte";
  import { playerScreenTexts as texts } from "./playerScreenTexts";
  import PlayerSnapshot from "./PlayerSnapshot.svelte";
  import { seatForPlayer, shownNomination } from "./seatForPlayer";
  import SeatNoteDialog from "./SeatNoteDialog.svelte";
  import VoteButton from "./VoteButton.svelte";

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
  /** A Guess or the Bluff is chosen in the one, short notes are written in the other. */
  const openAtSeats = new OpenAtSeats<"notedRole" | "shortNotes", PublicSeat>(() => view);

  // A dialog can cover the button to vote in the middle of the table.
  keepInReach(() => voteInReach);

  /** The one in the middle of the table. */
  let voteButtonInMiddle: HTMLButtonElement | undefined;

  const keepVoteButton: Attachment<HTMLButtonElement> = (button) => {
    voteButtonInMiddle = button;
    return () => (voteButtonInMiddle = undefined);
  };

  const notedSeat = $derived(openAtSeats.seatOf("notedRole"));
  const shortNoteSeat = $derived(openAtSeats.seatOf("shortNotes"));
  const clicks = $derived<SeatClicks>({
    onpicture: (seat: SeatId) => openAtSeats.toggleMenu(seat),
    ondisc: view.roleSet && ((seat: SeatId) => openAtSeats.openDialog("notedRole", seat)),
    ontags: (seat: SeatId) => openAtSeats.openDialog("shortNotes", seat),
    onremovetag: (seat: SeatId, note: number) => onnote({ seat, removeNote: note }),
  });
  const away = $derived(awayFromTable(page.talks));
  const isNominationShown = $derived(view.winner === undefined && view.nomination !== undefined);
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
</script>

{#snippet voteButton(isInMiddle: boolean)}
  {#if view.nomination && view.ownVote}
    <VoteButton
      vote={view.ownVote}
      attempt={view.nomination.attempt}
      {onact}
      {...isInMiddle ? tellingKey("hand", currentLanguage.value) : {}}
      {@attach isInMiddle && keepVoteButton}
    />
  {/if}
{/snippet}
{#snippet timer()}
  {#if view.timer}
    <TimerLine timer={view.timer} isOneLine={isNominationShown} />
  {/if}
{/snippet}
{#snippet voteInReach()}
  {@render voteButton(false)}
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
<TablePage {mesh}>
  {#snippet hand()}
    <HandButton
      isRaised={view.raisedHands.includes(view.ownSeat)}
      areHandsVotes={areHandsVotes(view)}
      {onact}
      voteButton={() => voteButtonInMiddle}
    />
  {/snippet}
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
      <TalkCover {mesh} timer={view.timer}>
        <TableCircle
          seats={view.seats}
          shownSeat={(seat: PublicSeat) => seatForPlayer(view, notes, seat, currentLanguage.value)}
          {clicks}
          ownSeat={view.ownSeat}
          {mesh}
          {away}
          raisedHands={view.raisedHands}
          nomination={shownNomination(view)}
          {openAtSeats}
        >
          {#snippet menu()}
            {#if openAtSeats.menu === view.ownSeat}
              <OwnSeatHints {view} />
            {:else if openAtSeats.menu !== undefined}
              <PersonActions person={openAtSeats.menu} />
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
                {timer}
              >
                {@render voteButton(true)}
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
            {#if !isNominationShown}
              {@render timer()}
            {/if}
            {#if view.roleSet && view.nomination === undefined}
              <p>{textIn(view.roleSet.name, currentLanguage.value)}</p>
            {/if}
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
    {onnote}
    onclose={openAtSeats.closeDialog}
  />
{/if}
{#if shortNoteSeat}
  <SeatNoteDialog
    seat={shortNoteSeat}
    {notes}
    bind:draft={openAtSeats.draft}
    {onnote}
    onclose={openAtSeats.closeDialog}
  />
{/if}

<style>
  p {
    font-size: var(--told-size);
    line-height: var(--told-line-height, inherit);
  }
</style>
