<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import ChatSection from "./ChatSection.svelte";
  import { pageChats } from "./pageChats";

  const page = pageChats();
  const { chats } = $derived(page);
</script>

{#each chats.own as chat (chat.partner)}
  <ChatSection {chat} />
{/each}
