<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import ChatField from "./ChatField.svelte";
  import ChatMessages from "./ChatMessages.svelte";
  import { chatTexts as texts, publicChatLockTexts } from "./chatTexts";
  import { pageChats } from "./pageChats";

  const page = pageChats();
  const { chats, onwrite } = $derived(page);
  const titleId = $props.id();
</script>

{#each chats.own as { partner, messages, lock } (partner)}
  <section aria-labelledby={titleId}>
    <h2 id={titleId}>{texts.publicChat[currentLanguage.value]}</h2>
    <ChatMessages {messages} />
    <ChatField
      lockReason={lock && publicChatLockTexts[lock][currentLanguage.value]}
      onsend={(text: string) => onwrite(partner, text)}
    />
  </section>
{/each}

<style>
  section {
    display: grid;
    gap: 8px;
    min-width: 0;
  }
</style>
