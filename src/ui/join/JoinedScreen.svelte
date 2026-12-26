<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PlayerSession, PlayerState } from "../../session/playerSession";
  import { providePageChats } from "../chat/pageChats.svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import PlayerScreen from "../player/PlayerScreen.svelte";
  import { providePageNotice } from "../table/pageNotice.svelte";
  import { providePageTalks } from "../talk/pageTalks.svelte";
  import TopBar from "../TopBar.svelte";
  import ConnectionStatus from "./ConnectionStatus.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  const { session }: { session: PlayerSession } = $props();
  const { state: playerState, view, clickCameTooLate, notes, mesh, notice } = $derived(session);

  const headings: Partial<Record<PlayerState, keyof typeof texts>> = {
    seatDeleted: "seatDeletedHeading",
    roomClosed: "roomClosedHeading",
  };
  const heading = $derived(headings[$playerState] ?? "heading");
  const hasEnded = $derived($playerState === "seatDeleted" || $playerState === "roomClosed");
  const seenTable = $derived(hasEnded ? undefined : $view);
  const seats = $derived(seenTable?.seats ?? []);

  providePageTalks(() => ({ session, ownPerson: seenTable?.ownSeat, seats }));
  providePageChats(() => ({ session, isModerator: false, seats }));
  providePageNotice(() => $notice);
</script>

{#if seenTable !== undefined}
  <PlayerScreen
    view={seenTable}
    moderatorAway={$playerState !== "seated"}
    clickCameTooLate={$clickCameTooLate}
    notes={$notes}
    {mesh}
    onnote={session.note}
    onact={session.act}
  />
{:else}
  <TopBar />
  <main class="message-screen">
    <h1>{texts[heading][currentLanguage.value]}</h1>
    <ConnectionStatus state={$playerState} />
  </main>
{/if}
