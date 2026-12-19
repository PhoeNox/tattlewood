<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { JoinedRoom } from "../../connection/room";
  import type { MediaAdapters } from "../../media/mediaLink";
  import type { OtherMedia } from "../../media/mesh";
  import { systemClock } from "../../session/clock";
  import {
    openPlayerSession,
    type PlayerSession,
    type PlayerState,
  } from "../../session/playerSession";
  import type { PlayerStorage } from "../../session/playerStorage";
  import type { PlayerAction } from "../../table/playerAction";
  import type { PlayerView } from "../../table/playerView";
  import { noNotes, type NoteChange, type PrivateNotes } from "../../table/privateNotes";
  import { currentLanguage } from "../currentLanguage.svelte";
  import PlayerScreen from "../player/PlayerScreen.svelte";
  import ConnectionStatus from "./ConnectionStatus.svelte";
  import JoinForm from "./JoinForm.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  interface Props {
    openRoom: () => JoinedRoom;
    storage: PlayerStorage;
    media: MediaAdapters;
  }

  const { openRoom, storage, media }: Props = $props();

  let session = $state.raw<PlayerSession>();
  let playerState = $state<PlayerState>("connecting");
  let view = $state.raw<PlayerView>();
  let notes = $state.raw<PrivateNotes>(noNotes);
  let others = $state.raw<readonly OtherMedia[]>([]);
  const headings: Partial<Record<PlayerState, keyof typeof texts>> = {
    seatDeleted: "seatDeletedHeading",
    roomClosed: "roomClosedHeading",
  };
  const heading = $derived(headings[playerState] ?? "heading");
  const hasEnded = $derived(playerState === "seatDeleted" || playerState === "roomClosed");

  $effect(() => {
    if (session === undefined) {
      return;
    }
    const stopState = session.state.subscribe((value) => (playerState = value));
    const stopView = session.view.subscribe((value) => (view = value));
    const stopNotes = session.notes.subscribe((value) => (notes = value));
    const stopOthers = session.mesh.others.subscribe((value) => (others = value));
    return () => {
      stopState();
      stopView();
      stopNotes();
      stopOthers();
    };
  });

  function join(playerName: string) {
    const room = openRoom();
    session = openPlayerSession(room, storage, playerName, systemClock, media);
  }

  const keptSeat = untrack(() => storage.seat());
  if (keptSeat !== undefined) {
    join(keptSeat.playerName);
  }

  onDestroy(() => session?.close());
</script>

{#if view !== undefined && !hasEnded}
  <PlayerScreen
    {view}
    moderatorAway={playerState !== "seated"}
    {notes}
    {others}
    onnote={(change: NoteChange) => session?.note(change)}
    onact={(action: PlayerAction) => session?.act(action)}
  />
{:else}
  <main class="message-screen">
    <h1>{texts[heading][currentLanguage.value]}</h1>
    {#if session === undefined}
      <JoinForm onjoin={join} />
    {:else}
      <ConnectionStatus state={playerState} />
    {/if}
  </main>
{/if}
