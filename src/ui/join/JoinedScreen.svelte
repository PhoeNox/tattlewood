<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PlayerSession, PlayerState } from "../../session/playerSession";
  import { withoutConnection } from "../../talk/directConnection";
  import { providePageChats } from "../chat/pageChats";
  import { currentLanguage } from "../currentLanguage.svelte";
  import PlayerScreen from "../player/PlayerScreen.svelte";
  import MediaControls from "../table/MediaControls.svelte";
  import { providePageTalks } from "../talk/pageTalks";
  import TalkNotices from "../talk/TalkNotices.svelte";
  import TopBar from "../TopBar.svelte";
  import ConnectionStatus from "./ConnectionStatus.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  const { session }: { session: PlayerSession } = $props();
  const {
    state: playerState, view, clickCameTooLate, notes, mesh, talks, chats,
  } = $derived(session);
  const { others } = $derived(mesh);

  const headings: Partial<Record<PlayerState, keyof typeof texts>> = {
    seatDeleted: "seatDeletedHeading",
    roomClosed: "roomClosedHeading",
  };
  const heading = $derived(headings[$playerState] ?? "heading");
  const hasEnded = $derived($playerState === "seatDeleted" || $playerState === "roomClosed");
  const seenTable = $derived(hasEnded ? undefined : $view);

  providePageTalks({
    get talks() { return $talks; },
    get ownPerson() { return seenTable?.ownSeat; },
    get seats() { return seenTable?.seats ?? []; },
    get withoutDirectConnection() { return withoutConnection($others); },
    get ontalk() { return session.talk; },
  });
  providePageChats({
    get chats() { return $chats; },
    get seats() { return seenTable?.seats ?? []; },
    isModerator: false,
    isHidden: false,
    get onwrite() { return session.write; },
    get onwriteagain() { return session.writeAgain; },
    get onread() { return session.markRead; },
    get onEnvelope() { return session.onEnvelope; },
  });
</script>

<TopBar>
  {#if seenTable !== undefined}
    <TalkNotices />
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
    onnote={session.note}
    onact={session.act}
  />
{:else}
  <main class="message-screen">
    <h1>{texts[heading][currentLanguage.value]}</h1>
    <ConnectionStatus state={$playerState} />
  </main>
{/if}
