<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatPartner } from "../../chat/chats";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { chatTexts as texts } from "./chatTexts";
  import { pageChats } from "./pageChats";

  const { partner }: { partner: ChatPartner } = $props();
  const page = pageChats();
</script>

<button type="button" onclick={() => page.opened.write(partner)}>
  {texts.write[currentLanguage.value]}
</button>

<style>
  button {
    justify-self: start;
  }
</style>
