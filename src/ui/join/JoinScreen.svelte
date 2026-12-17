<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy } from "svelte";
  import type { JoinedRoom } from "../../connection/room";
  import {
    openPlayerSession,
    type PlayerSession,
    type PlayerState,
  } from "../../session/playerSession";
  import type { PlayerView } from "../../table/playerView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import PlayerScreen from "../player/PlayerScreen.svelte";
  import ConnectionStatus from "./ConnectionStatus.svelte";
  import JoinForm from "./JoinForm.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  const { openRoom }: { openRoom: () => JoinedRoom } = $props();

  let session = $state.raw<PlayerSession>();
  let playerState = $state<PlayerState>("connecting");
  let view = $state.raw<PlayerView>();
  const heading = $derived(playerState === "seatDeleted" ? "seatDeletedHeading" : "heading");

  $effect(() => {
    if (session === undefined) {
      return;
    }
    const stopState = session.state.subscribe((value) => (playerState = value));
    const stopView = session.view.subscribe((value) => (view = value));
    return () => {
      stopState();
      stopView();
    };
  });

  function join(playerName: string) {
    const room = openRoom();
    session = openPlayerSession(room, playerName);
  }

  onDestroy(() => session?.close());
</script>

{#if playerState === "seated" && view !== undefined}
  <PlayerScreen {view} />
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
