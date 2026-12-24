<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatPartner } from "../../chat/chats";
  import { isListed } from "../../chat/chatsView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { chatTexts as texts } from "./chatTexts";
  import { pageChats } from "./pageChats.svelte";

  const { partner }: { partner: ChatPartner } = $props();
  const page = pageChats();
  const chat = $derived(page.chats.own.find((other) => other.partner === partner));
</script>

{#if chat && isListed(chat)}
  <button type="button" onclick={() => page.opened.write(partner)}>
    {texts.write[currentLanguage.value]}
  </button>
{/if}

<style>
  button {
    justify-self: start;
  }
</style>
