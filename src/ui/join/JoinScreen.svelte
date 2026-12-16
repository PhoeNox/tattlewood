<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy } from "svelte";
  import type { JoinedRoom } from "../../connection/room";
  import { openPlayerSession, type PlayerSession } from "../../session/playerSession";
  import { currentLanguage } from "../currentLanguage.svelte";
  import ConnectionStatus from "./ConnectionStatus.svelte";
  import JoinForm from "./JoinForm.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  const { openRoom }: { openRoom: () => JoinedRoom } = $props();

  let session = $state.raw<PlayerSession>();

  function join(playerName: string) {
    const room = openRoom();
    session = openPlayerSession(room, playerName);
  }

  onDestroy(() => session?.close());
</script>

<main class="message-screen">
  <h1>{texts.heading[currentLanguage.value]}</h1>
  {#if session === undefined}
    <JoinForm onjoin={join} />
  {:else}
    <ConnectionStatus state={session.state} />
  {/if}
</main>
