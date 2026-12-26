<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { HostedRoom } from "../../connection/room";
  import type { RoleId } from "../../content/roles";
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import type { MediaAdapters } from "../../media/mediaLink";
  import type { GameStorage } from "../../session/gameStorage";
  import { openModeratorSession } from "../../session/moderatorSession";
  import type { ArrivalId } from "../../session/seatLinks";
  import { systemClock } from "../../shared/clock";
  import type { Seat, SeatId } from "../../table/game";
  import { areHandsVotesIn } from "../../table/nomination";
  import { publicNomination } from "../../table/nominationView";
  import { theModerator } from "../../table/person";
  import { publicRoleSet } from "../../table/roleView";
  import { stageOf } from "../../table/stage";
  import { awayFromTable } from "../../talk/talksView";
  import { providePageChats } from "../chat/pageChats.svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { endingOnEscape } from "../lyingOver";
  import { drawerTexts } from "../table/drawerTexts";
  import HandButton from "../table/HandButton.svelte";
  import { OpenAtSeats } from "../table/openAtSeats.svelte";
  import { OpenDrawers } from "../table/openDrawers.svelte";
  import { providePageNotice } from "../table/pageNotice.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import RoleList from "../table/RoleList.svelte";
  import type { SeatClicks } from "../table/seatClicks";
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
  import ModeratorSeatMenu from "./ModeratorSeatMenu.svelte";
  import { openNightOrderAtNightfall } from "./nightOrderAtNightfall.svelte";
  import NightOrderPanel from "./NightOrderPanel.svelte";
  import { nightOrderTexts } from "./nightOrderTexts";
  import { NominationEntry } from "./nominationEntry.svelte";
  import RoleSetup from "./RoleSetup.svelte";
  import RoomProblems from "./RoomProblems.svelte";
  import { seatForModerator } from "./seatForModerator";
  import SeatMarkerDialog from "./SeatMarkerDialog.svelte";
  import SeatRoleDialog from "./SeatRoleDialog.svelte";
  import TimerDialog from "./TimerDialog.svelte";
  import { rememberedTimer, rememberTimer, type TimerSetting } from "./timerSetting";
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
  const { game, tableTime, connectedSeats, mesh, talks, notice } = session;
  const entry = new NominationEntry(game, session.act);
  const opened = new OpenDrawers();
  const openAtSeats = new OpenAtSeats<"role" | "markers", Seat>(() => $game);

  providePageTalks(() => ({ session, ownPerson: theModerator, seats: $game.seats }));
  providePageChats(() => ({ session, isModerator: true, seats: $game.seats }));
  providePageNotice(() => $notice);

  let isChoosingGame = $state(false);
  let isTimerOpen = $state(false);
  /** What is entered and not yet started. */
  let timerDraft = $state.raw<TimerSetting>();
  /** To be dealt. After a reload the Roles on the Seats are all that is left of the choice. */
  let chosenRoles = $state.raw<readonly RoleId[]>(
    untrack(() => $game.seats.flatMap((seat) => seat.trueRole ?? [])),
  );

  const menuSeat = $derived($game.seats.find((seat) => seat.id === openAtSeats.menu));
  const roleSeat = $derived(openAtSeats.seatOf("role"));
  const markerSeat = $derived(openAtSeats.seatOf("markers"));
  const away = $derived(awayFromTable($talks));
  const stage = $derived(stageOf($game));
  const phase = $derived(stage.kind === "running" ? stage.phase : undefined);
  const isPicking = $derived(entry.nominator !== undefined);
  const nomination = $derived(publicNomination($game, $tableTime));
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
    entry.cancel();
    isChoosingGame = false;
  });

  openNightOrderAtNightfall(opened, () => phase?.kind);

  $effect(() => (isPicking ? endingOnEscape(entry.cancel) : undefined));

  /** While a nomination is entered, a click on any part of a Seat picks it instead. */
  function clickSeat(seat: SeatId, open: () => void) {
    if (isPicking) entry.pick(seat);
    else open();
  }

  function shownSeat(seat: Seat) {
    const connected = $connectedSeats.has(seat.id);
    return seatForModerator($game, seat, $tableTime, connected, currentLanguage.value);
  }

  const clicks = $derived<SeatClicks>({
    onpicture: (seat: SeatId) => clickSeat(seat, () => openAtSeats.toggleMenu(seat)),
    ondisc: stage.kind === "noGame"
      ? undefined
      : (seat: SeatId) => clickSeat(seat, () => openAtSeats.openDialog("role", seat)),
    ontags: (seat: SeatId) => clickSeat(seat, () => openAtSeats.openDialog("markers", seat)),
    onremovetag: (seat: SeatId, marker: number) =>
      clickSeat(seat, () => removeMarker(seat, marker)),
  });

  /** The menu goes first, so that it gives the focus back to the picture. */
  function nominateBy(seat: Seat) {
    openAtSeats.closeMenu();
    entry.start(seat);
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

  function openTimer() {
    timerDraft ??= rememberedTimer(currentLanguage.value);
    isTimerOpen = true;
  }

  function startTimer(timer: TimerSetting) {
    session.act({ type: "startTimer", ...timer });
    rememberTimer(timer);
    timerDraft = undefined;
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
  {#snippet hand()}
    <HandButton
      isRaised={$game.raisedHands.includes(theModerator)}
      areHandsVotes={areHandsVotesIn($game)}
      onact={session.act}
    />
  {/snippet}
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
        <TalkCover {mesh} timer={$game.timer}>
          <TableCircle
            seats={$game.seats}
            {shownSeat}
            {clicks}
            {mesh}
            {away}
            raisedHands={$game.raisedHands}
            nomination={nomination?.state === "closed" ? undefined : nomination}
            {openAtSeats}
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
                onrecall={session.recall}
                onchoosegame={() => (isChoosingGame = true)}
                onopentimer={openTimer}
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
    onclose={openAtSeats.closeDialog}
  />
{/if}
{#if isTimerOpen && timerDraft}
  <TimerDialog
    bind:draft={timerDraft}
    onstart={startTimer}
    onclose={() => (isTimerOpen = false)}
  />
{/if}
{#if markerSeat}
  <SeatMarkerDialog
    seat={markerSeat}
    game={$game}
    bind:draft={openAtSeats.draft}
    onact={session.act}
    onclose={openAtSeats.closeDialog}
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
