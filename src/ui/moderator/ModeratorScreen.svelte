<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { HostedRoom } from "../../connection/room";
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import { textIn } from "../../content/text";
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
  import { stageOf } from "../../table/stage";
  import { withoutConnection } from "../../talk/directConnection";
  import { awayFromTable } from "../../talk/talksView";
  import ChatPanel from "../chat/ChatPanel.svelte";
  import { providePageChats } from "../chat/pageChats";
  import { droppingDoubleClicks } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { SeatSpace } from "../table/circleLayout";
  import MediaControls from "../table/MediaControls.svelte";
  import NominationCentre from "../table/NominationCentre.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import { phaseName } from "../table/phaseName";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import { onNewcomer } from "../talk/onNewcomer.svelte";
  import { providePageTalks } from "../talk/pageTalks";
  import TalkCover from "../talk/TalkCover.svelte";
  import TalkList from "../talk/TalkList.svelte";
  import TalkNotices from "../talk/TalkNotices.svelte";
  import WinnerLine from "../table/WinnerLine.svelte";
  import TopBar from "../TopBar.svelte";
  import ArrivalList from "./ArrivalList.svelte";
  import ChatSettings from "./ChatSettings.svelte";
  import ChooseGameScreen from "./ChooseGameScreen.svelte";
  import GameEnd from "./GameEnd.svelte";
  import HistoryPanel from "./HistoryPanel.svelte";
  import InvitationPanel from "./InvitationPanel.svelte";
  import LeaveRoom from "./LeaveRoom.svelte";
  import { moderatorScreenTexts as texts } from "./moderatorScreenTexts";
  import { moderatorSeatLabels } from "./moderatorSeatLabels";
  import NightOrderPanel from "./NightOrderPanel.svelte";
  import { NominationEntry } from "./nominationEntry.svelte";
  import NominationPanel from "./NominationPanel.svelte";
  import PendingDeaths from "./PendingDeaths.svelte";
  import PhaseSwitch from "./PhaseSwitch.svelte";
  import PickingQuestion from "./PickingQuestion.svelte";
  import RoleSetup from "./RoleSetup.svelte";
  import RoomProblems from "./RoomProblems.svelte";
  import SeatHandOver from "./SeatHandOver.svelte";
  import SeatPanel from "./SeatPanel.svelte";
  import { rememberedTurnRelay } from "./turnRelaySetting";
  import TurnRelaySettings from "./TurnRelaySettings.svelte";
  import VotePaceSettings from "./VotePaceSettings.svelte";

  interface Props {
    room: HostedRoom;
    storage: GameStorage;
    media: MediaAdapters;
    onleave: () => void;
  }

  const { room, storage, media, onleave }: Props = $props();

  const session = untrack(() => openModeratorSession(
    room, storage, systemClock, Math.random, media, rememberedTurnRelay,
  ));
  const { game, tableTime, connectedSeats, mesh, talks, chats } = session;
  const { others } = mesh;
  const entry = new NominationEntry(game, session.act);

  providePageTalks({
    ownPerson: theModerator,
    ontalk: session.talk,
    get talks() { return $talks; },
    get seats() { return $game.seats; },
    get withoutDirectConnection() { return withoutConnection($others); },
  });
  providePageChats({
    isModerator: true,
    onwrite: session.write,
    onwriteagain: session.writeAgain,
    onread: session.markRead,
    onEnvelope: session.onEnvelope,
    get chats() { return $chats; },
    get seats() { return $game.seats; },
    get isHidden() { return isChoosingGame; },
  });

  let selectedSeatId = $state<SeatId>();
  let isChoosingGame = $state(false);

  const selectedSeat = $derived($game.seats.find((seat) => seat.id === selectedSeatId));
  const away = $derived(awayFromTable($talks));
  const stage = $derived(stageOf($game));
  const phase = $derived(stage.kind === "running" ? stage.phase : undefined);
  const picking = $derived(entry.picking);
  const nomination = $derived(publicNomination($game, $tableTime));
  const dealtRoles = $derived($game.seats.flatMap((seat) => seat.trueRole ?? []));

  // the choice would hide who hears the Moderator now; hidden, it keeps what was chosen
  onNewcomer(() => (isChoosingGame = false));

  /** While a nomination is entered, a click on a Seat picks it instead of selecting it. */
  function clickSeat(seat: SeatId) {
    if (picking === undefined) {
      selectedSeatId = seat;
    } else {
      entry.pick(seat);
    }
  }

  function chooseGame(pair: { rulebook: Rulebook; roleSet: RoleSet }) {
    session.act({ type: "chooseGame", ...pair });
    isChoosingGame = false;
  }

  function leave() {
    session.leave();
    onleave();
  }

  onDestroy(session.close);
</script>

<PhaseGround {phase} />
<TopBar>
  <TalkNotices />
  <MediaControls {mesh} />
</TopBar>
<div hidden={isChoosingGame} {@attach droppingDoubleClicks}>
  <TableLayout>
    {#snippet left()}
      <RoomProblems {room} />
      {#if phase}
        <PhaseSwitch game={$game} onact={session.act} />
      {/if}
      <PendingDeaths seats={$game.seats} onact={session.act} />
      {#if phase?.kind === "night"}
        <NightOrderPanel game={$game} onact={session.act} />
      {:else if phase?.kind === "day"}
        <NominationPanel game={$game} now={$tableTime} {entry} onact={session.act} />
      {/if}
      {#if stage.kind === "running"}
        <HistoryPanel game={$game} />
      {/if}
      <InvitationPanel invitation={session.invitation} />
      <ArrivalList arrivals={session.arrivals} onadmit={session.admit} />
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
      {/if}
      {#if stage.kind === "running"}
        <GameEnd game={$game} rulebook={stage.rulebook} onact={session.act} />
      {/if}
      <ChatSettings settings={$game.chatSettings} onact={session.act} />
      <VotePaceSettings />
      <TurnRelaySettings onchange={session.turnRelayChanged} />
      <LeaveRoom onleave={leave} />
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
            {#if stage.kind !== "noGame" && $game.winner !== undefined}
              <WinnerLine teams={stage.rulebook.teams} winner={$game.winner} />
            {:else if picking !== undefined}
              <h2><PickingQuestion {picking} seats={$game.seats} /></h2>
            {:else if nomination !== undefined}
              <NominationCentre {nomination} seats={$game.seats} />
            {:else if phase}
              <h2>{phaseName(phase, currentLanguage.value)}</h2>
            {:else if $game.seats.length === 0}
              <h2>{texts.noSeats[currentLanguage.value]}</h2>
            {:else}
              <h2>{texts.seatCount[currentLanguage.value]($game.seats.length)}</h2>
            {/if}
            {#if stage.kind !== "noGame" && nomination === undefined && picking === undefined}
              <p>{textIn(stage.roleSet.name, currentLanguage.value)}</p>
            {/if}
            {#if stage.kind !== "running"}
              <button type="button" class="main" onclick={() => (isChoosingGame = true)}>
                {texts.chooseGame[currentLanguage.value]}
              </button>
            {/if}
          {/snippet}
          {#snippet seat(tableSeat: Seat, space: SeatSpace)}
            {@const connected = $connectedSeats.has(tableSeat.id)}
            {@const language = currentLanguage.value}
            <SeatToken
              {space}
              playerName={tableSeat.playerName}
              labels={moderatorSeatLabels($game.roleSet, tableSeat, connected, language)}
              life={lifeOf(tableSeat)}
              canVote={canVote($game, tableSeat)}
              hand={nomination?.hands.includes(tableSeat.id)}
              faded={!connected}
              away={away.has(tableSeat.id)}
              selected={tableSeat.id === selectedSeatId}
              onselect={() => clickSeat(tableSeat.id)}
            />
          {/snippet}
        </TableCircle>
      </TalkCover>
    {/snippet}
    {#snippet right()}
      <TalkList />
      <ChatPanel />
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
  </TableLayout>
</div>
<div hidden={!isChoosingGame} {@attach droppingDoubleClicks}>
  <ChooseGameScreen
    clearsGame={stage.kind !== "noGame"}
    onchoose={chooseGame}
    onback={() => (isChoosingGame = false)}
  />
</div>

<style>
  p {
    font-size: clamp(14px, 2.5cqi, 18px);
  }
</style>
