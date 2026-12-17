<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { PlayerView, PublicSeat } from "../../table/playerView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nameOf } from "../table/nameOf";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import ModeratorAway from "./ModeratorAway.svelte";
  import OwnRole from "./OwnRole.svelte";
  import OwnSeatPanel from "./OwnSeatPanel.svelte";
  import { playerScreenTexts as texts } from "./playerScreenTexts";
  import RoleList from "./RoleList.svelte";

  const { view, moderatorAway }: { view: PlayerView; moderatorAway: boolean } = $props();

  const ownSeat = $derived(view.seats.find((seat) => seat.id === view.ownSeat));
    const ownRoleName = $derived(nameOf(view.roleSet?.roles, view.believedRole, currentLanguage.value));
</script>

<TableLayout>
  {#snippet left()}
    {#if moderatorAway}
      <ModeratorAway />
    {/if}
    {#if view.roleSet && view.rolesShown}
      <OwnRole
        roleSet={view.roleSet}
        believedRole={view.believedRole}
        believedTeam={view.believedTeam}
      />
    {:else}
      <OwnSeatPanel playerName={ownSeat?.playerName ?? ""} />
    {/if}
  {/snippet}
  {#snippet table()}
    <TableCircle seats={view.seats}>
      {#snippet centre()}
        {#if !view.rolesShown}
          <h2>{texts.waitingForGame[currentLanguage.value]}</h2>
        {/if}
        {#if view.roleSet}
          <p>{textIn(view.roleSet.name, currentLanguage.value)}</p>
        {/if}
      {/snippet}
      {#snippet seat({ id, playerName }: PublicSeat)}
        <SeatToken
          {playerName}
          role={id === view.ownSeat ? ownRoleName : undefined}
          notes={id === view.ownSeat ? [texts.you[currentLanguage.value]] : []}
          selected={id === view.ownSeat}
        />
      {/snippet}
    </TableCircle>
  {/snippet}
  {#snippet right()}
    {#if view.roleSet}
      <RoleList roleSet={view.roleSet} />
    {/if}
  {/snippet}
</TableLayout>

<style>
  h2 {
    font-size: clamp(22px, 6cqi, 40px);
  }

  p {
    font-size: clamp(14px, 2.5cqi, 18px);
  }
</style>
