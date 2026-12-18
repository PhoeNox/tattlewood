<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { SeatId } from "../../table/game";
  import type { PlayerAction } from "../../table/playerAction";
  import type { PlayerView, PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import { droppingDoubleClicks } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nameOf } from "../table/nameOf";
  import NominationCentre from "../table/NominationCentre.svelte";
  import PhaseGround from "../table/PhaseGround.svelte";
  import { phaseName } from "../table/phaseName";
  import SeatToken from "../table/SeatToken.svelte";
  import TableCircle from "../table/TableCircle.svelte";
  import TableLayout from "../table/TableLayout.svelte";
  import { tableTexts } from "../table/tableTexts";
  import WinnerLine from "../table/WinnerLine.svelte";
  import HandButton from "./HandButton.svelte";
  import ModeratorAway from "./ModeratorAway.svelte";
  import OwnRole from "./OwnRole.svelte";
  import OwnSeatPanel from "./OwnSeatPanel.svelte";
  import { playerScreenTexts as texts } from "./playerScreenTexts";
  import PlayerSnapshot from "./PlayerSnapshot.svelte";
  import RoleList from "./RoleList.svelte";
  import SeatNotes from "./SeatNotes.svelte";
  import { seatNotesTexts } from "./seatNotesTexts";

  interface Props {
    view: PlayerView;
    moderatorAway: boolean;
    notes: PrivateNotes;
    onnote: (change: NoteChange) => void;
    onact: (action: PlayerAction) => void;
  }

  const { view, moderatorAway, notes, onnote, onact }: Props = $props();

  let selectedSeatId = $state<SeatId>();

  const ownSeat = $derived(view.seats.find((seat) => seat.id === view.ownSeat));
  const selectedSeat = $derived(
    view.seats.find((seat) => seat.id === selectedSeatId && seat.id !== view.ownSeat),
  );

  function roleName(role: string | undefined): string | undefined {
    return nameOf(view.roleSet?.roles, role, currentLanguage.value);
  }

  /**
   * Once everything is revealed, every Seat shows its Roles and Team instead of "you" or a Guess;
   * the Team goes without "Team", because a longer line would wrap into the next Seat.
   */
  function tokenOf(id: SeatId): { role?: string; notes: string[] } {
    const revealed = view.revealedRoles?.find((other) => other.seat === id);
    if (revealed !== undefined) {
      const believedName = roleName(revealed.believedRole);
      const teamName = nameOf(view.roleSet?.teams, revealed.team, currentLanguage.value);
      const believed = believedName ? [tableTexts.believes[currentLanguage.value](believedName)] : [];
      const team = teamName ? [teamName] : [];
      return { role: roleName(revealed.trueRole), notes: [...believed, ...team] };
    }
    if (id === view.ownSeat) {
      return { role: roleName(view.believedRole), notes: [texts.you[currentLanguage.value]] };
    }
    const guess = roleName(notes.guesses[id]);
    const role = guess && seatNotesTexts.guessOnSeat[currentLanguage.value](guess);
    const lines = id in notes.notes ? [seatNotesTexts.hasNote[currentLanguage.value]] : [];
    return { role, notes: lines };
  }
</script>

<PhaseGround phase={view.rolesShown ? view.phase : undefined} />
<div {@attach droppingDoubleClicks}>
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
      {#if view.snapshot}
        <PlayerSnapshot snapshot={view.snapshot} />
      {/if}
      {#if view.seats.length > 1}
        <SeatNotes seat={selectedSeat} roleSet={view.roleSet} {notes} {onnote} />
      {/if}
    {/snippet}
    {#snippet table()}
      <TableCircle seats={view.seats} pointer={view.nomination?.pointer?.at}>
        {#snippet centre()}
          {#if view.winner !== undefined}
            <WinnerLine teams={view.roleSet?.teams ?? []} winner={view.winner} />
          {:else if view.nomination}
            {@const nomination = view.nomination}
            <NominationCentre {nomination} seats={view.seats}>
              {#if nomination.state === "voting"}
                {@const raised = nomination.hands.includes(view.ownSeat)}
                <HandButton
                  {raised}
                  locked={nomination.pointer?.locked.includes(view.ownSeat) ?? false}
                  canVote={raised || (ownSeat?.canVote ?? false)}
                  {onact}
                />
              {/if}
            </NominationCentre>
          {:else if !view.rolesShown}
            <h2>{texts.waitingForGame[currentLanguage.value]}</h2>
          {:else if view.phase}
            <h2>{phaseName(view.phase, currentLanguage.value)}</h2>
          {/if}
          {#if view.roleSet && view.nomination === undefined}
            <p>{textIn(view.roleSet.name, currentLanguage.value)}</p>
          {/if}
        {/snippet}
        {#snippet seat({ id, playerName, alive, canVote }: PublicSeat)}
          {@const token = tokenOf(id)}
          <SeatToken
            {playerName}
            life={alive ? "alive" : "dead"}
            {canVote}
            role={token.role}
            notes={token.notes}
            hand={view.nomination?.hands.includes(id)}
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
</div>

<style>
  h2 {
    font-size: clamp(22px, 6cqi, 40px);
  }

  p {
    font-size: clamp(14px, 2.5cqi, 18px);
  }
</style>
