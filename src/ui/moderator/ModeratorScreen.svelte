<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { HostedRoom } from "../../connection/room";
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import type { MediaAdapters } from "../../media/mediaLink";
  import { systemClock } from "../../session/clock";
  import type { GameStorage } from "../../session/gameStorage";
  import { openModeratorSession } from "../../session/moderatorSession";
  import type { ArrivalId } from "../../session/seatLinks";
  import type { Seat, SeatId } from "../../table/game";
  import { lifeOf } from "../../table/life";
  import { canVote } from "../../table/nomination";
  import { publicNomination } from "../../table/nominationView";
  import { theModerator } from "../../table/person";
  import { publicRoleSet } from "../../table/roleView";
  import { stageOf } from "../../table/stage";
  import { awayFromTable } from "../../talk/talksView";
  import { providePageChats } from "../chat/pageChats.svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatPlace } from "../table/circleLayout";
  import ConversationDrawers from "../table/ConversationDrawers.svelte";
  import DrawerSide, { type Drawer } from "../table/DrawerSide.svelte";
  import { drawerTexts } from "../table/drawerTexts";
  import { OpenDrawers } from "../table/openDrawers.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import RoleList from "../table/RoleList.svelte";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import TablePage from "../table/TablePage.svelte";
  import { onNewcomer } from "../talk/onNewcomer.svelte";
  import { providePageTalks } from "../talk/pageTalks.svelte";
  import TalkCover from "../talk/TalkCover.svelte";
  import ArrivalNotices from "./ArrivalNotices.svelte";
  import ChooseGameScreen from "./ChooseGameScreen.svelte";
  import HistoryPanel from "./HistoryPanel.svelte";
  import { historyPanelTexts } from "./historyPanelTexts";
  import ModeratorCentre from "./ModeratorCentre.svelte";
  import ModeratorMenu from "./ModeratorMenu.svelte";
  import { moderatorSeatLabels } from "./moderatorSeatLabels";
  import NightOrderPanel from "./NightOrderPanel.svelte";
  import { nightOrderTexts } from "./nightOrderTexts";
  import { NominationEntry } from "./nominationEntry.svelte";
  import NominationPanel from "./NominationPanel.svelte";
  import PendingDeaths from "./PendingDeaths.svelte";
  import PhaseSwitch from "./PhaseSwitch.svelte";
  import RoleSetup from "./RoleSetup.svelte";
  import RoomProblems from "./RoomProblems.svelte";
  import SeatHandOver from "./SeatHandOver.svelte";
  import SeatMarkerDialog from "./SeatMarkerDialog.svelte";
  import { seatMarkersTexts } from "./seatMarkersTexts";
  import SeatPanel from "./SeatPanel.svelte";
  import SeatRoleDialog from "./SeatRoleDialog.svelte";
  import { turnRelaySetting } from "./turnRelaySetting";

  interface Props {
    room: HostedRoom;
    storage: GameStorage;
    media: MediaAdapters;
    onleave: () => void;
  }

  const { room, storage, media, onleave }: Props = $props();

  const session = untrack(() => openModeratorSession(
    room, storage, systemClock, Math.random, media, turnRelaySetting,
  ));
  const { game, tableTime, connectedSeats, mesh, talks } = session;
  const entry = new NominationEntry(game, session.act);
  const opened = new OpenDrawers();

  providePageTalks(() => ({ session, ownPerson: theModerator, seats: $game.seats }));
  providePageChats(() => ({ session, isModerator: true, seats: $game.seats }));

  let selectedSeatId = $state<SeatId>();
  /** Whose Role is being chosen in the dialog. */
  let roleSeatId = $state<SeatId>();
  /** Whose Markers the dialog is open for. */
  let markerSeatId = $state<SeatId>();
  /** Markers typed and not yet placed, which stay while their dialog is closed. */
  let markerDrafts = $state<Partial<Record<SeatId, string>>>({});
  let isChoosingGame = $state(false);

  const selectedSeat = $derived($game.seats.find((seat) => seat.id === selectedSeatId));
  const roleSeat = $derived($game.seats.find((seat) => seat.id === roleSeatId));
  const markerSeat = $derived($game.seats.find((seat) => seat.id === markerSeatId));
  const away = $derived(awayFromTable($talks));
  const stage = $derived(stageOf($game));
  const phase = $derived(stage.kind === "running" ? stage.phase : undefined);
  const picking = $derived(entry.picking);
  const nomination = $derived(publicNomination($game, $tableTime));
  const dealtRoles = $derived($game.seats.flatMap((seat) => seat.trueRole ?? []));
  /** Before a game they stand in the middle, unless a Private Talk covers it. */
  const areArrivalsNotices = $derived(stage.kind === "running" || $talks.ownTalk !== undefined);
  const hasPendingDeath = $derived($game.seats.some((seat) => lifeOf(seat) === "pendingDeath"));

  const drawers = $derived.by((): Drawer[] => {
    const language = currentLanguage.value;
    const hasGame = stage.kind !== "noGame";
    const isRunning = stage.kind === "running";
    // choosing the Roles to deal takes the place of the Night Order until they are shown
    const nightTitle = isRunning ? drawerTexts.night : drawerTexts.deal;
    return [
      { isOffered: hasGame, id: "night", title: nightTitle[language], content: night },
      { isOffered: hasGame, id: "roles", title: drawerTexts.roles[language], content: roles },
      {
        isOffered: isRunning, id: "history", title: historyPanelTexts.history[language],
        content: history,
      },
      { isOffered: true, id: "seat", title: drawerTexts.seat[language], content: selected },
      {
        isOffered: isRunning || hasPendingDeath, id: "game", title: drawerTexts.game[language],
        content: running,
      },
    ].filter(({ isOffered }) => isOffered);
  });

  // either would hide who hears the Moderator now; the choice of a game keeps what was chosen
  onNewcomer(() => {
    isChoosingGame = false;
    roleSeatId = undefined;
    markerSeatId = undefined;
  });

  const gameNumber = $derived($game.gameNumber);

  // a cleared game keeps its Seats, but nothing that was typed for them
  $effect(() => {
    void gameNumber;
    markerDrafts = {};
  });

  /** While a nomination is entered, a click on any part of a Seat picks it instead. */
  function clickSeat(seat: SeatId, open: (seat: SeatId) => void) {
    if (picking === undefined) {
      open(seat);
    } else {
      entry.pick(seat);
    }
  }

  function select(seat: SeatId) {
    selectedSeatId = seat;
    opened.open("right", "seat");
  }

  function chooseRole(seat: SeatId) {
    roleSeatId = seat;
  }

  function openMarkers(seat: SeatId) {
    markerSeatId = seat;
  }

  function removeMarker(seat: SeatId, marker: number) {
    session.act({ type: "removeMarker", seat, marker });
  }

  function chooseGame(pair: { rulebook: Rulebook; roleSet: RoleSet }) {
    session.act({ type: "chooseGame", ...pair });
    isChoosingGame = false;
    opened.open("right", "night");
  }

  function leave() {
    session.leave();
    onleave();
  }

  onDestroy(session.close);
</script>

{#snippet night()}
  {#if stage.kind === "preparing"}
    {#key stage.roleSet}
      <RoleSetup
        rulebook={stage.rulebook}
        roleSet={stage.roleSet}
        seatCount={$game.seats.length}
        {dealtRoles}
        onact={session.act}
      />
    {/key}
  {:else if phase?.kind === "night"}
    <NightOrderPanel game={$game} onact={session.act} />
  {:else}
    <p class="soft">{nightOrderTexts.onlyAtNight[currentLanguage.value]}</p>
  {/if}
{/snippet}
{#snippet roles()}
  {#if stage.kind !== "noGame"}
    <RoleList roleSet={publicRoleSet(stage.roleSet, stage.rulebook)} />
  {/if}
{/snippet}
{#snippet history()}
  <HistoryPanel game={$game} />
{/snippet}
{#snippet selected()}
  {#key selectedSeat?.id}
    <SeatPanel
      seat={selectedSeat}
      game={$game}
      connected={selectedSeat !== undefined && $connectedSeats.has(selectedSeat.id)}
      onact={session.act}
    />
  {/key}
  {#if selectedSeat !== undefined && !$connectedSeats.has(selectedSeat.id)}
    {@const seat = selectedSeat}
    <SeatHandOver
      arrivals={session.arrivals}
      onhandover={(arrival: ArrivalId) => session.admit(arrival, seat.id)}
    />
  {/if}
{/snippet}
{#snippet running()}
  {#if phase}
    <PhaseSwitch game={$game} onact={session.act} />
  {/if}
  <PendingDeaths seats={$game.seats} onact={session.act} />
  {#if phase?.kind === "day"}
    <NominationPanel game={$game} now={$tableTime} {entry} onact={session.act} />
  {/if}
{/snippet}

<PhaseGround {phase} />
<TablePage {mesh}>
  {#snippet notices()}
    <RoomProblems {room} />
    {#if areArrivalsNotices}
      <ArrivalNotices arrivals={session.arrivals} onadmit={session.admit} />
    {/if}
  {/snippet}
  {#snippet menu()}
    <ModeratorMenu {session} onleave={leave} />
  {/snippet}
  <div class="table" hidden={isChoosingGame}>
    <TableLayout>
      {#snippet left()}
        <ConversationDrawers {opened} isHidden={isChoosingGame} />
      {/snippet}
      {#snippet table()}
        <TalkCover {mesh}>
          <TableCircle
            seats={$game.seats}
            {mesh}
            {away}
            pointer={nomination?.pointer?.at}
            timetable={nomination?.timetable}
          >
            {#snippet centre()}
              <ModeratorCentre
                game={$game}
                {nomination}
                {picking}
                invitation={session.invitation}
                arrivals={areArrivalsNotices ? undefined : session.arrivals}
                onadmit={session.admit}
                onchoosegame={() => (isChoosingGame = true)}
              />
            {/snippet}
            {#snippet seat(tableSeat: Seat, place: SeatPlace, pictureTitle?: string)}
              {@const connected = $connectedSeats.has(tableSeat.id)}
              {@const language = currentLanguage.value}
              <SeatToken
                {place}
                {pictureTitle}
                playerName={tableSeat.playerName}
                labels={moderatorSeatLabels($game, tableSeat, connected, language)}
                life={lifeOf(tableSeat)}
                canVote={canVote($game, tableSeat)}
                hand={nomination?.hands.includes(tableSeat.id)}
                absent={!connected}
                away={away.has(tableSeat.id)}
                selected={tableSeat.id === selectedSeatId}
                onselect={() => clickSeat(tableSeat.id, select)}
                ondisc={stage.kind === "noGame"
                  ? undefined
                  : () => clickSeat(tableSeat.id, chooseRole)}
                tagging={{
                  addName: seatMarkersTexts.add[language](tableSeat.playerName),
                  removeName: seatMarkersTexts.remove[language],
                  onopen: () => clickSeat(tableSeat.id, openMarkers),
                  onremove: (marker: number) =>
                    clickSeat(tableSeat.id, (seat) => removeMarker(seat, marker)),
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
  </div>
  <div class="game-choice" hidden={!isChoosingGame}>
    <ChooseGameScreen
      clearsGame={stage.kind !== "noGame"}
      onchoose={chooseGame}
      onback={() => (isChoosingGame = false)}
    />
  </div>
</TablePage>
{#if roleSeat && stage.kind !== "noGame"}
  <SeatRoleDialog
    seat={roleSeat}
    rulebook={stage.rulebook}
    roleSet={stage.roleSet}
    rolesShown={stage.kind === "running"}
    onact={session.act}
    onclose={() => (roleSeatId = undefined)}
  />
{/if}
{#if markerSeat}
  <SeatMarkerDialog
    seat={markerSeat}
    game={$game}
    bind:draft={markerDrafts[markerSeat.id]}
    onact={session.act}
    onclose={() => (markerSeatId = undefined)}
  />
{/if}

<style>
  .table {
    height: 100%;
  }

  .game-choice {
    height: 100%;
    overflow-y: auto;
  }
</style>
