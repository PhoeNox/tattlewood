<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatMessage } from "../../chat/chats";
  import { theModerator } from "../../table/person";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { tableTexts } from "../table/tableTexts";

  const { messages }: { messages: readonly ChatMessage[] } = $props();
</script>

{#snippet content(name: string | undefined, text: string)}
  <strong>{name}</strong>
  <span>{text}</span>
{/snippet}

<div class="scroller" role="log">
  <ol>
    {#each messages as message (message.id)}
      <li>
        {#if message.from === theModerator}
          <!-- Set apart by more than the name, which a Player may have as well. -->
          <div class="moderator" role="note">
            {@render content(tableTexts.moderator[currentLanguage.value], message.text)}
          </div>
        {:else}
          {@render content(message.senderName, message.text)}
        {/if}
      </li>
    {/each}
  </ol>
</div>

<style>
  /* Reversed, so that it starts at the newest message and stays there as long as nobody scrolls. */
  .scroller {
    display: flex;
    flex-direction: column-reverse;
    max-height: 40vh;
    overflow-y: auto;
    scrollbar-color: var(--edge) transparent;
    scrollbar-width: thin;
  }

  ol {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
    overflow-wrap: anywhere;
  }

  .moderator {
    padding: 6px 10px;
    border: 2px solid var(--edge);
    border-radius: 8px;
  }

  span {
    display: block;
    white-space: pre-wrap;
  }
</style>
