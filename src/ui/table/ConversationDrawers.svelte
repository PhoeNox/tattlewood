<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatSettings } from "../../content/chatSettings";
  import ChatPanel from "../chat/ChatPanel.svelte";
  import { chatTexts } from "../chat/chatTexts";
  import { pageChats } from "../chat/pageChats.svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import TalkList from "../talk/TalkList.svelte";
  import DrawerSide, { type Drawer } from "./DrawerSide.svelte";
  import { drawerTexts } from "./drawerTexts";
  import type { OpenDrawers } from "./openDrawers.svelte";

  interface Props {
    opened: OpenDrawers;
    /** For a Player, who is told them. */
    chatRules?: ChatSettings;
    /** While the screen shows something else in place of the table. */
    isHidden?: boolean;
  }

  const { opened, chatRules, isHidden = false }: Props = $props();
  const page = pageChats();

  const unread = $derived(page.chats.own.reduce((sum, chat) => sum + chat.unread, 0));
  const badge = $derived(
    unread === 0 ? undefined : { count: unread, text: chatTexts.unread[currentLanguage.value](unread) },
  );
  const drawers = $derived<Drawer[]>([
    { id: "talks", title: drawerTexts.talks[currentLanguage.value], content: talks },
    { id: "chats", title: chatTexts.chats[currentLanguage.value], content: chats, badge },
  ]);

  /** Whoever begins to write does so at a Seat; the field takes the focus once it is seen. */
  $effect(() => {
    if (page.opened.toWrite !== undefined) opened.open("left", "chats");
  });
</script>

{#snippet talks()}
  <TalkList />
{/snippet}
{#snippet chats()}
  <ChatPanel rules={chatRules} isHidden={isHidden || opened.left !== "chats"} />
{/snippet}

<DrawerSide side="left" {drawers} {opened} />
