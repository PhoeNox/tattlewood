<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatPartner } from "../../chat/chats";
  import type { ChatSettings } from "../../content/chatSettings";
  import { playerNameAt } from "../../table/game";
  import { occupantKey, occupantsOf } from "../../table/occupant";
  import { theModerator } from "../../table/person";
  import { currentLanguage } from "../currentLanguage.svelte";
  import ChatSection from "./ChatSection.svelte";
  import {
    betweenRuleTexts, chatTexts as texts, moderatorRuleTexts, noticedByRuleTexts, openRuleTexts,
    publicRuleTexts, readByRuleTexts,
  } from "./chatTexts";
  import { pageChats } from "./pageChats.svelte";
  import ReadAlongChats from "./ReadAlongChats.svelte";

  interface Props {
    /** For a Player, who is told them; the Moderator sets them elsewhere. */
    rules?: ChatSettings;
    /** While nobody sees the panel, so that nothing in it counts as read. */
    isHidden?: boolean;
  }

  const { rules, isHidden = false }: Props = $props();
  const page = pageChats();
  const { chats, seats } = $derived(page);
  const occupants = $derived(occupantsOf(seats));
  const titleId = $props.id();

  function titleOf(partner: ChatPartner) {
    if (partner === "table") return texts.publicChat[currentLanguage.value];
    if (partner === theModerator) return texts.moderatorChat[currentLanguage.value];
    return playerNameAt(seats, partner);
  }
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.chats[currentLanguage.value]}</h2>
  {#if rules}
    <div class="soft">
      <p>{publicRuleTexts[rules.public][currentLanguage.value]}</p>
      <p>{moderatorRuleTexts[rules.moderator][currentLanguage.value]}</p>
      <p>{betweenRuleTexts[rules.players.between][currentLanguage.value]}</p>
      {#if rules.players.between !== "nobody"}
        <p>{openRuleTexts[rules.players.open][currentLanguage.value]}</p>
        <p>{readByRuleTexts[rules.players.readBy][currentLanguage.value]}</p>
        <p>{noticedByRuleTexts[rules.players.noticedBy][currentLanguage.value]}</p>
      {/if}
    </div>
  {/if}
  <!-- by the Occupant, so that nothing typed for the one before stays -->
  {#each chats.own as chat (occupantKey(occupants, chat.partner))}
    <ChatSection {chat} title={titleOf(chat.partner)} {isHidden} />
  {/each}
  {#if chats.readAlong.length > 0}
    <ReadAlongChats chats={chats.readAlong} />
  {/if}
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    min-width: 0;
  }
</style>
