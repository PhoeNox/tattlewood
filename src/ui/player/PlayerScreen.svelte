<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { SeatId } from "../../table/game";
  import type { PlayerView, PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nameOf } from "../table/nameOf";
  import PhaseGround from "../table/PhaseGround.svelte";
  import { phaseName } from "../table/phaseName";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import ModeratorAway from "./ModeratorAway.svelte";
  import OwnRole from "./OwnRole.svelte";
  import OwnSeatPanel from "./OwnSeatPanel.svelte";
  import { playerScreenTexts as texts } from "./playerScreenTexts";
  import RoleList from "./RoleList.svelte";
  import SeatNotes from "./SeatNotes.svelte";
  import { seatNotesTexts } from "./seatNotesTexts";

  interface Props {
    view: PlayerView;
    moderatorAway: boolean;
    notes: PrivateNotes;
    onnote: (change: NoteChange) => void;
  }

  const { view, moderatorAway, notes, onnote }: Props = $props();

  let selectedSeatId = $state<SeatId>();

  const ownSeat = $derived(view.seats.find((seat) => seat.id === view.ownSeat));
  const selectedSeat = $derived(
    view.seats.find((seat) => seat.id === selectedSeatId && seat.id !== view.ownSeat),
  );

  function roleName(role: string | undefined): string | undefined {
    return nameOf(view.roleSet?.roles, role, currentLanguage.value);
  }

  function discOf(id: SeatId): string | undefined {
    if (id === view.ownSeat) {
      return roleName(view.believedRole);
    }
    const guess = roleName(notes.guesses[id]);
    return guess && seatNotesTexts.guessOnSeat[currentLanguage.value](guess);
  }

  function linesOf(id: SeatId): string[] {
    if (id === view.ownSeat) {
      return [texts.you[currentLanguage.value]];
    }
    return id in notes.notes ? [seatNotesTexts.hasNote[currentLanguage.value]] : [];
  }
</script>

<PhaseGround phase={view.rolesShown ? view.phase : undefined} />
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
    {#if view.seats.length > 1}
      <SeatNotes seat={selectedSeat} roleSet={view.roleSet} {notes} {onnote} />
    {/if}
  {/snippet}
  {#snippet table()}
    <TableCircle seats={view.seats}>
      {#snippet centre()}
        {#if !view.rolesShown}
          <h2>{texts.waitingForGame[currentLanguage.value]}</h2>
        {:else if view.phase}
          <h2>{phaseName(view.phase, currentLanguage.value)}</h2>
        {/if}
        {#if view.roleSet}
          <p>{textIn(view.roleSet.name, currentLanguage.value)}</p>
        {/if}
      {/snippet}
      {#snippet seat({ id, playerName, alive }: PublicSeat)}
        <SeatToken
          {playerName}
          life={alive ? "alive" : "dead"}
          role={discOf(id)}
          notes={linesOf(id)}
          selected={id === (selectedSeat?.id ?? view.ownSeat)}
          onselect={() => (selectedSeatId = id)}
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
