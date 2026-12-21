<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { JoinedRoom } from "../../connection/room";
  import type { MediaAdapters } from "../../media/mediaLink";
  import type { OtherMedia, OwnMedia } from "../../media/mesh";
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
  import MediaControls from "../table/MediaControls.svelte";
  import TableSound from "../table/TableSound.svelte";
  import TopBar from "../TopBar.svelte";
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
  let own = $state.raw<OwnMedia>({
    takesPart: false, replaced: false, microphone: "off", camera: "off", speaking: false,
  });
  let others = $state.raw<readonly OtherMedia[]>([]);
  let camerasHidden = $state(false);
  const headings: Partial<Record<PlayerState, keyof typeof texts>> = {
    seatDeleted: "seatDeletedHeading",
    roomClosed: "roomClosedHeading",
  };
  const heading = $derived(headings[playerState] ?? "heading");
  const hasEnded = $derived(playerState === "seatDeleted" || playerState === "roomClosed");
  const seenTable = $derived(hasEnded ? undefined : view);

  $effect(() => {
    if (session === undefined) {
      return;
    }
    const stopState = session.state.subscribe((value) => (playerState = value));
    const stopView = session.view.subscribe((value) => (view = value));
    const stopNotes = session.notes.subscribe((value) => (notes = value));
    const stopOwn = session.mesh.own.subscribe((value) => (own = value));
    const stopOthers = session.mesh.others.subscribe((value) => (others = value));
    const stopHidden = session.mesh.camerasHidden.subscribe((value) => (camerasHidden = value));
    return () => {
      stopState();
      stopView();
      stopNotes();
      stopOwn();
      stopOthers();
      stopHidden();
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

<TopBar>
  {#if seenTable !== undefined}
    <MediaControls
      {own}
      onturnmicrophone={(on: boolean) => session?.mesh.turnMicrophone(on)}
      onturncamera={(on: boolean) => session?.mesh.turnCamera(on)}
    >
      <TableSound {others} />
    </MediaControls>
  {/if}
</TopBar>
{#if seenTable !== undefined}
  <PlayerScreen
    view={seenTable}
    moderatorAway={playerState !== "seated"}
    {notes}
    {own}
    {others}
    {camerasHidden}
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
