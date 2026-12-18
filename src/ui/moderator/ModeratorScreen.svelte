<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { HostedRoom } from "../../connection/room";
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import { textIn } from "../../content/text";
  import type { GameStorage } from "../../session/gameStorage";
  import { openModeratorSession, systemClock, type ArrivalId } from "../../session/moderatorSession";
  import { playerNameAt, type Seat, type SeatId } from "../../table/game";
  import { canVote } from "../../table/lastVote";
  import { lifeOf } from "../../table/life";
  import { markersOf } from "../../table/markers";
  import { publicNomination } from "../../table/nominationView";
  import { droppingDoubleClicks } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { gameChoiceTexts } from "../gameChoice/gameChoiceTexts";
  import { nameOf } from "../table/nameOf";
  import NominationCentre from "../table/NominationCentre.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import { phaseName } from "../table/phaseName";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import { tableTexts } from "../table/tableTexts";
  import WinnerLine from "../table/WinnerLine.svelte";
  import ArrivalList from "./ArrivalList.svelte";
  import ChooseGameScreen from "./ChooseGameScreen.svelte";
  import GameEnd from "./GameEnd.svelte";
  import HistoryPanel from "./HistoryPanel.svelte";
  import InvitationPanel from "./InvitationPanel.svelte";
  import LeaveRoom from "./LeaveRoom.svelte";
  import { moderatorScreenTexts as texts } from "./moderatorScreenTexts";
  import NightOrderPanel from "./NightOrderPanel.svelte";
  import NominationPanel from "./NominationPanel.svelte";
  import { nominationPanelTexts } from "./nominationPanelTexts";
  import PendingDeaths from "./PendingDeaths.svelte";
  import PhaseSwitch from "./PhaseSwitch.svelte";
  import type { Picking } from "./picking";
  import RoleSetup from "./RoleSetup.svelte";
  import RoomProblems from "./RoomProblems.svelte";
  import SeatHandOver from "./SeatHandOver.svelte";
  import SeatPanel from "./SeatPanel.svelte";
  import TurnRelaySettings from "./TurnRelaySettings.svelte";
  import VotePaceSettings from "./VotePaceSettings.svelte";

  interface Props {
    room: HostedRoom;
    storage: GameStorage;
    onleave?: () => void;
  }

  const { room, storage, onleave = () => {} }: Props = $props();

  const session = untrack(() => openModeratorSession(room, storage, systemClock, Math.random));
  const { game, connectedSeats } = session;

  let selectedSeatId = $state<SeatId>();
  let isChoosingGame = $state(false);
  let picking = $state<Picking>();

  const selectedSeat = $derived($game.seats.find((seat) => seat.id === selectedSeatId));
  const nomination = $derived(publicNomination($game));
  const dealtRoles = $derived($game.seats.flatMap((seat) => seat.trueRole ?? []));

  function roleName(role: string | undefined): string | undefined {
    return nameOf($game.roleSet?.roles, role, currentLanguage.value);
  }

  function notesOf({ id, trueRole, believedRole }: Seat): string[] {
    const believed = believedRole !== undefined && believedRole !== trueRole
      ? [tableTexts.believes[currentLanguage.value](roleName(believedRole) ?? "")]
      : [];
    const offline = $connectedSeats.has(id) ? [] : [texts.offline[currentLanguage.value]];
    return [...believed, ...offline];
  }

  const phaseKey = $derived(`${$game.phase?.kind} ${$game.phase?.number}`);

  $effect(() => {
    void phaseKey;
    picking = undefined;
  });

  /** While a nomination is entered, a click on a Seat picks it instead of selecting it. */
  function clickSeat(seat: SeatId) {
    if (picking === undefined) {
      selectedSeatId = seat;
    } else if (picking.nominator === undefined) {
      picking = { nominator: seat };
    } else {
      session.act({ type: "nominate", nominator: picking.nominator, nominee: seat });
      picking = undefined;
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

<PhaseGround phase={$game.rolesDealtOut ? $game.phase : undefined} />
<div hidden={isChoosingGame} {@attach droppingDoubleClicks}>
  <TableLayout>
    {#snippet left()}
      <RoomProblems {room} />
      {#if $game.rolesDealtOut}
        <PhaseSwitch game={$game} onact={session.act} />
      {/if}
      <PendingDeaths seats={$game.seats} onact={session.act} />
      {#if $game.rolesDealtOut && $game.phase?.kind === "night"}
        <NightOrderPanel game={$game} onact={session.act} />
      {:else if $game.rolesDealtOut && $game.phase?.kind === "day"}
        <NominationPanel
          game={$game}
          {picking}
          onpick={(next: Picking | undefined) => (picking = next)}
          onact={session.act}
        />
      {/if}
      {#if $game.rolesDealtOut}
        <HistoryPanel game={$game} />
      {/if}
      <InvitationPanel invitation={session.invitation} />
      <ArrivalList arrivals={session.arrivals} onadmit={session.admit} />
      {#if $game.rulebook && $game.roleSet && !$game.rolesDealtOut}
        {#key $game.roleSet}
          <RoleSetup
            rulebook={$game.rulebook}
            roleSet={$game.roleSet}
            seatCount={$game.seats.length}
            {dealtRoles}
            onact={session.act}
          />
        {/key}
      {/if}
      {#if $game.rulebook && $game.rolesDealtOut}
        <GameEnd game={$game} rulebook={$game.rulebook} onact={session.act} />
      {/if}
      <VotePaceSettings />
      <TurnRelaySettings />
      <LeaveRoom onleave={leave} />
    {/snippet}
    {#snippet table()}
      <TableCircle seats={$game.seats} pointer={nomination?.pointer?.at}>
        {#snippet centre()}
          {#if $game.rulebook && $game.winner !== undefined}
            <WinnerLine teams={$game.rulebook.teams} winner={$game.winner} />
          {:else if picking !== undefined}
            <h2>
              {picking.nominator === undefined
                ? nominationPanelTexts.whoNominates[currentLanguage.value]
                : nominationPanelTexts.whomNominates[currentLanguage.value](
                  playerNameAt($game.seats, picking.nominator) ?? "",
                )}
            </h2>
          {:else if nomination !== undefined}
            <NominationCentre {nomination} seats={$game.seats} />
          {:else if $game.rolesDealtOut && $game.phase}
            <h2>{phaseName($game.phase, currentLanguage.value)}</h2>
          {:else if $game.seats.length === 0}
            <h2>{texts.noSeats[currentLanguage.value]}</h2>
          {:else}
            <h2>{texts.seatCount[currentLanguage.value]($game.seats.length)}</h2>
          {/if}
          {#if $game.roleSet && nomination === undefined && picking === undefined}
            <p>{textIn($game.roleSet.name, currentLanguage.value)}</p>
          {/if}
          {#if !$game.rolesDealtOut}
            <button type="button" class="main" onclick={() => (isChoosingGame = true)}>
              {gameChoiceTexts.title[currentLanguage.value]}
            </button>
          {/if}
        {/snippet}
        {#snippet seat(tableSeat: Seat)}
          <SeatToken
            playerName={tableSeat.playerName}
            role={roleName(tableSeat.trueRole)}
            life={lifeOf(tableSeat)}
            canVote={canVote($game, tableSeat)}
            notes={notesOf(tableSeat)}
            markers={markersOf(tableSeat).map(({ text }) => textIn(text, currentLanguage.value))}
            hand={nomination?.hands.includes(tableSeat.id)}
            faded={!$connectedSeats.has(tableSeat.id)}
            selected={tableSeat.id === selectedSeatId}
            onselect={() => clickSeat(tableSeat.id)}
          />
        {/snippet}
      </TableCircle>
    {/snippet}
    {#snippet right()}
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
    clearsRoles={dealtRoles.length > 0}
    onchoose={chooseGame}
    onback={() => (isChoosingGame = false)}
  />
</div>

<style>
  h2 {
    font-size: clamp(22px, 6cqi, 40px);
  }

  p {
    font-size: clamp(14px, 2.5cqi, 18px);
  }
</style>
