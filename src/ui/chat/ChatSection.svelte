<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { OwnChat } from "../../chat/chatsView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import ChatField from "./ChatField.svelte";
  import ChatMessages from "./ChatMessages.svelte";
  import { chatTexts as texts, publicChatLockTexts } from "./chatTexts";
  import { pageChats } from "./pageChats";

  const { chat }: { chat: OwnChat } = $props();
  const page = pageChats();
  const titleId = $props.id();

  let isOpen = $state(false);
  let visibilityState = $state<DocumentVisibilityState>("visible");
  const isLookedAt = $derived(isOpen && !page.isHidden && visibilityState === "visible");
  const lockReason = $derived(chat.lock && publicChatLockTexts[chat.lock][currentLanguage.value]);

  // also whatever arrives while it is looked at
  $effect(() => {
    if (isLookedAt && chat.unread > 0) page.onread(chat.partner);
  });
</script>

<svelte:document bind:visibilityState />

<section aria-labelledby={titleId}>
  <details bind:open={isOpen}>
    <summary>
      <h2 id={titleId}>{texts.publicChat[currentLanguage.value]}</h2>
      {#if chat.unread > 0}
        <span class="unread">{texts.unread[currentLanguage.value](chat.unread)}</span>
      {/if}
    </summary>
    <div class="chat">
      <ChatMessages
        messages={chat.messages}
        isLocked={chat.lock !== undefined}
        onwriteagain={page.onwriteagain}
      />
      <ChatField {lockReason} onsend={(text: string) => page.onwrite(chat.partner, text)} />
    </div>
  </details>
</section>

<style>
  section {
    min-width: 0;
  }

  h2 {
    display: inline;
    font-size: inherit;
  }

  .unread {
    margin-left: 6px;
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--lantern);
    color: var(--lantern-ink);
    font: 700 0.7em var(--text);
  }

  .chat {
    display: grid;
    gap: 8px;
    margin-top: 8px;
  }
</style>
