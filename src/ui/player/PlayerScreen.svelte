<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PlayerView, PublicSeat } from "../../table/playerView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import ModeratorAway from "./ModeratorAway.svelte";
  import OwnSeatPanel from "./OwnSeatPanel.svelte";
  import { playerScreenTexts as texts } from "./playerScreenTexts";

  const { view, moderatorAway }: { view: PlayerView; moderatorAway: boolean } = $props();

  const ownSeat = $derived(view.seats.find((seat) => seat.id === view.ownSeat));
</script>

<TableLayout>
  {#snippet left()}
    {#if moderatorAway}
      <ModeratorAway />
    {/if}
    <OwnSeatPanel playerName={ownSeat?.playerName ?? ""} />
  {/snippet}
  {#snippet table()}
    <TableCircle seats={view.seats}>
      {#snippet centre()}
        <h2>{texts.waitingForGame[currentLanguage.value]}</h2>
      {/snippet}
      {#snippet seat({ id, playerName }: PublicSeat)}
        <SeatToken
          {playerName}
          notes={id === view.ownSeat ? [texts.you[currentLanguage.value]] : []}
          selected={id === view.ownSeat}
        />
      {/snippet}
    </TableCircle>
  {/snippet}
</TableLayout>

<style>
  h2 {
    font-size: clamp(22px, 6cqi, 40px);
  }
</style>
