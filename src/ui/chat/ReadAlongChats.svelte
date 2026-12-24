<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ReadAlongChat } from "../../chat/chatsView";
  import { playerNameAt, type SeatId } from "../../table/game";
  import { currentLanguage } from "../currentLanguage.svelte";
  import ChatMessages from "./ChatMessages.svelte";
  import { chatTexts as texts } from "./chatTexts";
  import { pageChats } from "./pageChats";

  /** For the Moderator, who only reads them, so nothing here counts as unread. */
  const { chats }: { chats: readonly ReadAlongChat[] } = $props();
  const page = pageChats();
  const titleId = $props.id();

  function titleOf([one, other]: readonly [SeatId, SeatId]) {
    const nameOf = (seat: SeatId) => playerNameAt(page.seats, seat) ?? "";
    return texts.pair[currentLanguage.value](nameOf(one), nameOf(other));
  }
</script>

<section aria-labelledby={titleId}>
  <details>
    <summary><h3 id={titleId}>{texts.chatsReadAlong[currentLanguage.value]}</h3></summary>
    <div class="group">
      {#each chats as { between, messages } (between.join(" "))}
        <details>
          <summary><h4>{titleOf(between)}</h4></summary>
          <ChatMessages {messages} isLocked onwriteagain={page.onwriteagain} />
        </details>
      {/each}
    </div>
  </details>
</section>

<style>
  section {
    min-width: 0;
  }

  h3,
  h4 {
    display: inline;
    font-size: inherit;
    overflow-wrap: anywhere;
  }

  .group {
    display: grid;
    gap: 8px;
    margin-top: 8px;
    padding-left: 12px;
  }
</style>
