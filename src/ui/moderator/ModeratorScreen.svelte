<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { HostedRoom } from "../../connection/room";
  import type { GameStorage } from "../../session/gameStorage";
  import { openModeratorSession, type ArrivalId } from "../../session/moderatorSession";
  import type { Seat, SeatId } from "../../table/game";
  import { currentLanguage } from "../currentLanguage.svelte";
  import GameChoice from "../gameChoice/GameChoice.svelte";
  import { gameChoiceTexts } from "../gameChoice/gameChoiceTexts";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import ArrivalList from "./ArrivalList.svelte";
  import InvitationPanel from "./InvitationPanel.svelte";
  import { moderatorScreenTexts as texts } from "./moderatorScreenTexts";
  import RoomProblems from "./RoomProblems.svelte";
  import SeatHandOver from "./SeatHandOver.svelte";
  import SeatPanel from "./SeatPanel.svelte";
  import TurnRelaySettings from "./TurnRelaySettings.svelte";

  const { room, storage }: { room: HostedRoom; storage: GameStorage } = $props();

  const session = untrack(() => openModeratorSession(room, storage, Date.now, Math.random));
  const { game, connectedSeats } = session;

  let selectedSeatId = $state<SeatId>();
  let isChoosingGame = $state(false);

  const selectedSeat = $derived($game.seats.find((seat) => seat.id === selectedSeatId));

  onDestroy(session.close);
</script>

<div hidden={isChoosingGame}>
  <TableLayout>
    {#snippet left()}
      <RoomProblems {room} />
      <InvitationPanel invitation={session.invitation} />
      <ArrivalList arrivals={session.arrivals} onadmit={session.admit} />
      <TurnRelaySettings />
    {/snippet}
    {#snippet table()}
      <TableCircle seats={$game.seats}>
        {#snippet centre()}
          {#if $game.seats.length === 0}
            <h2>{texts.noSeats[currentLanguage.value]}</h2>
          {:else}
            <h2>{texts.seatCount[currentLanguage.value]($game.seats.length)}</h2>
          {/if}
          <button type="button" class="main" onclick={() => (isChoosingGame = true)}>
            {gameChoiceTexts.title[currentLanguage.value]}
          </button>
        {/snippet}
        {#snippet seat({ id, playerName }: Seat)}
          {@const connected = $connectedSeats.has(id)}
          <SeatToken
            {playerName}
            notes={connected ? [] : [texts.offline[currentLanguage.value]]}
            faded={!connected}
            selected={id === selectedSeatId}
            onselect={() => (selectedSeatId = id)}
          />
        {/snippet}
      </TableCircle>
    {/snippet}
    {#snippet right()}
      <SeatPanel
        seat={selectedSeat}
        connected={selectedSeat !== undefined && $connectedSeats.has(selectedSeat.id)}
        onact={session.act}
      />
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
<div hidden={!isChoosingGame}>
  <button type="button" class="back" onclick={() => (isChoosingGame = false)}>
    {texts.backToTable[currentLanguage.value]}
  </button>
  <GameChoice />
</div>

<style>
  h2 {
    font-size: clamp(22px, 6cqi, 40px);
  }

  .back {
    position: absolute;
    top: 16px;
    left: 16px;
  }
</style>
