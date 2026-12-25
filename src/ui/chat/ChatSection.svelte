<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { isListed, type OwnChat } from "../../chat/chatsView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import ChatField from "./ChatField.svelte";
  import ChatMessages from "./ChatMessages.svelte";
  import { chatTexts as texts, lockTextOf } from "./chatTexts";
  import { pageChats } from "./pageChats.svelte";

  interface Props {
    chat: OwnChat;
    title: string | undefined;
    /** While nobody sees the panel it is in. */
    isHidden: boolean;
  }

  const { chat, title, isHidden }: Props = $props();
  const page = pageChats();
  const titleId = $props.id();

  let textarea = $state<HTMLTextAreaElement>();
  const isOpen = $derived(page.opened.partner === chat.partner);
  let visibilityState = $state<DocumentVisibilityState>("visible");
  const isLookedAt = $derived(isOpen && !isHidden && visibilityState === "visible");
  const lockReason = $derived(
    chat.lock && lockTextOf(page.isModerator, chat.partner, chat.lock)[currentLanguage.value],
  );

  // also whatever arrives while it is looked at
  $effect(() => {
    if (isLookedAt && chat.unread > 0) page.markRead(chat.partner);
  });

  // nothing hidden can take the focus
  $effect(() => {
    if (isHidden || page.opened.toWrite !== chat.partner) return;
    page.opened.toWrite = undefined;
    textarea?.focus();
  });
</script>

<svelte:document bind:visibilityState />

<!-- Only hidden while it is not listed, so that what was typed in it stays. -->
<section aria-labelledby={titleId} hidden={!isListed(chat)}>
  <details bind:open={() => isOpen, (open) => page.opened.fold(chat.partner, open)}>
    <summary>
      <h3 id={titleId}>{title}</h3>
      {#if chat.unread > 0}
        <span class="unread">{texts.unread[currentLanguage.value](chat.unread)}</span>
      {/if}
    </summary>
    <div class="chat">
      {#if chat.readAlong !== undefined}
        {@const reading = chat.readAlong ? texts.readByModerator : texts.notReadByModerator}
        <p class="soft">{reading[currentLanguage.value]}</p>
      {/if}
      {#if chat.copiesWait}
        <p class="soft">{texts.copiesWait[currentLanguage.value]}</p>
      {/if}
      <ChatMessages
        messages={chat.messages}
        readAlong={chat.readAlong}
        isLocked={chat.lock !== undefined}
      />
      <ChatField
        bind:textarea
        {lockReason}
        onsend={(text: string) => page.write(chat.partner, text)}
      />
    </div>
  </details>
</section>

<style>
  section {
    min-width: 0;
  }

  h3 {
    display: inline;
    font-size: inherit;
    overflow-wrap: anywhere;
  }

  .unread {
    margin-left: 6px;
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--panel);
    font: 700 0.7em var(--text);
  }

  .chat {
    display: grid;
    gap: 8px;
    margin-top: 8px;
  }
</style>
