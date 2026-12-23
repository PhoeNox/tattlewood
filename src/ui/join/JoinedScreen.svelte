<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PlayerSession, PlayerState } from "../../session/playerSession";
  import { currentLanguage } from "../currentLanguage.svelte";
  import PlayerScreen from "../player/PlayerScreen.svelte";
  import MediaControls from "../table/MediaControls.svelte";
  import TalkNotices from "../talk/TalkNotices.svelte";
  import TopBar from "../TopBar.svelte";
  import ConnectionStatus from "./ConnectionStatus.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  const { session }: { session: PlayerSession } = $props();
  const { state: playerState, view, clickCameTooLate, notes, mesh, talks } = $derived(session);

  const headings: Partial<Record<PlayerState, keyof typeof texts>> = {
    seatDeleted: "seatDeletedHeading",
    roomClosed: "roomClosedHeading",
  };
  const heading = $derived(headings[$playerState] ?? "heading");
  const hasEnded = $derived($playerState === "seatDeleted" || $playerState === "roomClosed");
  const seenTable = $derived(hasEnded ? undefined : $view);
</script>

<TopBar>
  {#if seenTable !== undefined}
    <TalkNotices
      askedBy={$talks.askedBy}
      declinedBy={$talks.declinedBy}
      seats={seenTable.seats}
      ontalk={session.talk}
    />
    <MediaControls {mesh} />
  {/if}
</TopBar>
{#if seenTable !== undefined}
  <PlayerScreen
    view={seenTable}
    moderatorAway={$playerState !== "seated"}
    clickCameTooLate={$clickCameTooLate}
    notes={$notes}
    {mesh}
    talks={$talks}
    onnote={session.note}
    onact={session.act}
    ontalk={session.talk}
  />
{:else}
  <main class="message-screen">
    <h1>{texts[heading][currentLanguage.value]}</h1>
    <ConnectionStatus state={$playerState} />
  </main>
{/if}
