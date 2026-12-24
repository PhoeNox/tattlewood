<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatPartner } from "../../chat/chats";
  import { playerNameAt } from "../../table/game";
  import { theModerator } from "../../table/person";
  import { currentLanguage } from "../currentLanguage.svelte";
  import ChatSection from "./ChatSection.svelte";
  import { chatTexts as texts } from "./chatTexts";
  import { pageChats } from "./pageChats";

  const page = pageChats();
  const { chats, seats } = $derived(page);
  const titleId = $props.id();

  function titleOf(partner: ChatPartner) {
    if (partner === "table") return texts.publicChat[currentLanguage.value];
    if (partner === theModerator) return texts.moderatorChat[currentLanguage.value];
    return playerNameAt(seats, partner);
  }

  /** New when the Seat goes to someone else, so that nothing typed for the one before stays. */
  function keyOf(partner: ChatPartner) {
    const handOvers = seats.find(({ id }) => id === partner)?.handOvers ?? 0;
    return `${partner} ${handOvers}`;
  }
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.chats[currentLanguage.value]}</h2>
  {#each chats.own as chat (keyOf(chat.partner))}
    <ChatSection {chat} title={titleOf(chat.partner)} />
  {/each}
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    min-width: 0;
  }
</style>
