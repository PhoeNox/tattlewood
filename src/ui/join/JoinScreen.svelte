<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { JoinedRoom } from "../../connection/room";
  import type { MediaAdapters } from "../../media/mediaLink";
  import { systemClock } from "../../session/clock";
  import { openPlayerSession, type PlayerSession } from "../../session/playerSession";
  import type { PlayerStorage } from "../../session/playerStorage";
  import { currentLanguage } from "../currentLanguage.svelte";
  import TopBar from "../TopBar.svelte";
  import JoinedScreen from "./JoinedScreen.svelte";
  import JoinForm from "./JoinForm.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  interface Props {
    openRoom: () => JoinedRoom;
    storage: PlayerStorage;
    media: MediaAdapters;
  }

  const { openRoom, storage, media }: Props = $props();

  let session = $state.raw<PlayerSession>();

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

{#if session === undefined}
  <TopBar />
  <main class="message-screen">
    <h1>{texts.heading[currentLanguage.value]}</h1>
    <JoinForm onjoin={join} />
  </main>
{:else}
  <JoinedScreen {session} />
{/if}
