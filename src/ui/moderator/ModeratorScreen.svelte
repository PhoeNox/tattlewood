<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { HostedRoom } from "../../connection/room";
  import type { RoleId } from "../../content/roles";
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import type { MediaAdapters } from "../../media/mediaLink";
  import { systemClock } from "../../session/clock";
  import type { GameStorage } from "../../session/gameStorage";
  import { openModeratorSession } from "../../session/moderatorSession";
  import type { ArrivalId } from "../../session/seatLinks";
  import type { Seat, SeatId } from "../../table/game";
  import { lifeOf } from "../../table/life";
  import { canVote, currentNomination } from "../../table/nomination";
  import { publicNomination } from "../../table/nominationView";
  import { theModerator } from "../../table/person";
  import { publicRoleSet } from "../../table/roleView";
  import { shownVote } from "../../table/shownVote";
  import { stageOf } from "../../table/stage";
  import { awayFromTable } from "../../talk/talksView";
  import { providePageChats } from "../chat/pageChats.svelte";
  import { closingOnEscape } from "../closingOnEscape";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatPlace } from "../table/circleLayout";
  import { drawerTexts } from "../table/drawerTexts";
  import { nominationPart } from "../table/nominationPart";
  import { OpenDrawers } from "../table/openDrawers.svelte";
  import { OpenMenu } from "../table/openMenu.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import RoleList from "../table/RoleList.svelte";
  import SeatToken from "../table/SeatToken.svelte";
  import SideDrawers, { type Drawer } from "../table/SideDrawers.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import TablePage from "../table/TablePage.svelte";
  import TalkAndChatDrawers from "../table/TalkAndChatDrawers.svelte";
  import { onNewcomer } from "../talk/onNewcomer.svelte";
  import { providePageTalks } from "../talk/pageTalks.svelte";
  import TalkCover from "../talk/TalkCover.svelte";
  import ArrivalNotices from "./ArrivalNotices.svelte";
  import ChooseGameScreen from "./ChooseGameScreen.svelte";
  import HistoryPanel from "./HistoryPanel.svelte";
  import { historyPanelTexts } from "./historyPanelTexts";
  import ModeratorCentre from "./ModeratorCentre.svelte";
  import ModeratorMenu from "./ModeratorMenu.svelte";
  import { duringVote, moderatorSeatLabels } from "./moderatorSeatLabels";
  import ModeratorSeatMenu from "./ModeratorSeatMenu.svelte";
  import { openNightOrderAtNightfall } from "./nightOrderAtNightfall.svelte";
  import NightOrderPanel from "./NightOrderPanel.svelte";
  import { nightOrderTexts } from "./nightOrderTexts";
  import { NominationEntry } from "./nominationEntry.svelte";
  import RoleSetup from "./RoleSetup.svelte";
  import RoomProblems from "./RoomProblems.svelte";
  import SeatMarkerDialog from "./SeatMarkerDialog.svelte";
  import { seatMarkersTexts } from "./seatMarkersTexts";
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
  const openMenu = new OpenMenu(() => $game.seats);

  providePageTalks(() => ({ session, ownPerson: theModerator, seats: $game.seats }));
  providePageChats(() => ({ session, isModerator: true, seats: $game.seats }));

  /** Whose Role is being chosen in the dialog. */
  let roleSeatId = $state<SeatId>();
  /** Whose Markers the dialog is open for. */
  let markerSeatId = $state<SeatId>();
  /** Markers typed and not yet placed, which stay while their dialog is closed. */
  let markerDrafts = $state<Partial<Record<SeatId, string>>>({});
  let isChoosingGame = $state(false);
  /** To be dealt. After a reload the Roles on the Seats are all that is left of the choice. */
  let chosenRoles = $state.raw<readonly RoleId[]>(
    untrack(() => $game.seats.flatMap((seat) => seat.trueRole ?? [])),
  );

  const menuSeat = $derived($game.seats.find((seat) => seat.id === openMenu.person));
  const roleSeat = $derived($game.seats.find((seat) => seat.id === roleSeatId));
  const markerSeat = $derived($game.seats.find((seat) => seat.id === markerSeatId));
  const away = $derived(awayFromTable($talks));
  const stage = $derived(stageOf($game));
  const phase = $derived(stage.kind === "running" ? stage.phase : undefined);
  const isPicking = $derived(entry.nominator !== undefined);
  const nomination = $derived(publicNomination($game, $tableTime));
  const weights = $derived.by(() => {
    const hands = currentNomination($game, $tableTime)?.hands ?? [];
    const bySeat = hands.map(({ seat, weight }) => [seat, weight] as const);
    return new Map(bySeat);
  });
  /** Before a game they stand in the middle, unless that is covered or gone. */
  const areArrivalsNotices = $derived(
    stage.kind === "running" || isChoosingGame || $talks.ownTalk !== undefined,
  );

  const drawers = $derived.by((): Drawer[] => {
    const language = currentLanguage.value;
    const hasGame = stage.kind !== "noGame";
    const isRunning = stage.kind === "running";
    return [
      // choosing the Roles to deal takes the place of the Night Order until they are shown
      {
        isOffered: stage.kind === "preparing", id: "deal" as const,
        title: drawerTexts.deal[language], content: deal,
      },
      {
        isOffered: isRunning, id: "night" as const, title: drawerTexts.night[language],
        content: night, renewedBy: phase?.kind,
      },
      {
        isOffered: hasGame, id: "roles" as const, title: drawerTexts.roles[language],
        content: roles,
      },
      {
        isOffered: isRunning, id: "history" as const, title: historyPanelTexts.history[language],
        content: history,
      },
    ].filter(({ isOffered }) => isOffered);
  });

  // each would hide who hears the Moderator now; the choice of a game keeps what was chosen
  onNewcomer(() => {
    openMenu.close();
    entry.cancel();
    isChoosingGame = false;
    roleSeatId = undefined;
    markerSeatId = undefined;
  });

  openNightOrderAtNightfall(opened, () => phase?.kind);

  $effect(() => (isPicking ? closingOnEscape(entry.cancel) : undefined));

  const gameNumber = $derived($game.gameNumber);

  // a cleared game keeps its Seats, but nothing that was typed for them
  $effect(() => {
    void gameNumber;
    markerDrafts = {};
  });

  /** While a nomination is entered, a click on any part of a Seat picks it instead. */
  function clickSeat(seat: SeatId, open: (seat: SeatId) => void) {
    if (isPicking) entry.pick(seat);
    else open(seat);
  }

  function voteOf(seat: SeatId) {
    return nomination && shownVote(nomination, seat, (voter) => weights.get(voter) ?? 1);
  }

  function toggleMenu(seat: SeatId) {
    openMenu.toggle(seat);
  }

  /** The menu goes first, so that it gives the focus back to the picture. */
  function nominateBy(seat: Seat) {
    openMenu.close();
    entry.start(seat);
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
    chosenRoles = [];
    isChoosingGame = false;
    opened.open("right", "deal");
  }

  function leave() {
    session.leave();
    onleave();
  }

  onDestroy(session.close);
</script>

{#snippet deal()}
  {#if stage.kind === "preparing"}
    <RoleSetup
      rulebook={stage.rulebook}
      roleSet={stage.roleSet}
      seatCount={$game.seats.length}
      bind:chosen={chosenRoles}
    />
  {/if}
{/snippet}
{#snippet night()}
  {#if phase?.kind === "night"}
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
        <TalkAndChatDrawers {opened} isHidden={isChoosingGame} />
      {/snippet}
      {#snippet table()}
        <TalkCover {mesh}>
          <TableCircle
            seats={$game.seats}
            {mesh}
            {away}
            nomination={nomination?.state === "closed" ? undefined : nomination}
            pointer={nomination?.pointer?.at}
            timetable={nomination?.timetable}
            {openMenu}
          >
            {#snippet menu()}
              {#if menuSeat}
                {@const { id } = menuSeat}
                <ModeratorSeatMenu
                  seat={menuSeat}
                  game={$game}
                  connected={$connectedSeats.has(id)}
                  arrivals={session.arrivals}
                  onact={session.act}
                  onnominate={() => nominateBy(menuSeat)}
                  onhandover={(arrival: ArrivalId) => session.admit(arrival, id)}
                />
              {/if}
            {/snippet}
            {#snippet centre()}
              <ModeratorCentre
                game={$game}
                {nomination}
                {entry}
                {chosenRoles}
                invitation={session.invitation}
                arrivals={areArrivalsNotices ? undefined : session.arrivals}
                onadmit={session.admit}
                onact={session.act}
                onchoosegame={() => (isChoosingGame = true)}
              />
            {/snippet}
            {#snippet seat(tableSeat: Seat, place: SeatPlace, pictureTitle?: string)}
              {@const connected = $connectedSeats.has(tableSeat.id)}
              {@const language = currentLanguage.value}
              {@const labels = moderatorSeatLabels($game, tableSeat, connected, language)}
              {@const vote = voteOf(tableSeat.id)}
              <SeatToken
                {place}
                {pictureTitle}
                playerName={tableSeat.playerName}
                labels={vote === undefined ? labels : duringVote(labels)}
                life={lifeOf(tableSeat)}
                canVote={canVote($game, tableSeat)}
                part={nomination && nominationPart(nomination, tableSeat.id)}
                hand={nomination?.hands.includes(tableSeat.id)}
                {vote}
                absent={!connected}
                away={away.has(tableSeat.id)}
                isMenuOpen={tableSeat.id === openMenu.person}
                onselect={() => clickSeat(tableSeat.id, toggleMenu)}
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
        <SideDrawers side="right" {drawers} {opened} />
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
