<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatMessage } from "../../chat/chats";
  import { theModerator } from "../../table/person";
  import type { Phase } from "../../table/phase";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { phaseName } from "../table/phaseName";
  import { tableTexts } from "../table/tableTexts";
  import { chatTexts as texts } from "./chatTexts";
  import { pageChats } from "./pageChats.svelte";

  interface Props {
    messages: readonly ChatMessage[];
    /**
     * Whether the Moderator reads what is written now; only in a Chat that says for each message
     * whether they do, with a line wherever that changes.
     */
    readAlong?: boolean;
    isLocked: boolean;
  }

  const { messages, readAlong, isLocked }: Props = $props();
  const page = pageChats();

  /** Two senders may use the same id in the copies, which the Moderator sees side by side. */
  function keyOf({ from, id }: ChatMessage) {
    return `${from} ${id}`;
  }

  function isRead(message: ChatMessage) {
    return message.readAlong === true;
  }

  function isSamePhase(phase?: Phase, other?: Phase) {
    return phase?.kind === other?.kind && phase?.number === other?.number;
  }

  /**
   * The Phases that a line names before the message with that key. A message that has not arrived
   * has none yet and draws no line.
   */
  const lines = $derived.by(() => {
    const dated = messages.filter(({ phase }) => phase !== undefined);
    const first = dated.filter(({ phase }, index) => !isSamePhase(phase, dated[index - 1]?.phase));
    return new Map(first.map((message) => [keyOf(message), message.phase!]));
  });
</script>

{#snippet readingLine(isReadFromHere: boolean)}
  {@const line = isReadFromHere ? texts.readFromHere : texts.notReadFromHere}
  <li class="line soft">{line[currentLanguage.value]}</li>
{/snippet}

{#snippet content(name: string | undefined, text: string)}
  <strong>{name}</strong>
  <span>{text}</span>
{/snippet}

<div class="scroller" role="log">
  <ol>
    {#each messages as message, index (keyOf(message))}
      {@const phase = lines.get(keyOf(message))}
      {#if phase}
        <li class="line soft">{phaseName(phase, currentLanguage.value)}</li>
      {/if}
      {#if readAlong !== undefined && index > 0 && isRead(message) !== isRead(messages[index - 1])}
        {@render readingLine(isRead(message))}
      {/if}
      <li>
        {#if message.from === theModerator}
          <!-- Set apart by more than the name, which a Player may have as well. -->
          <div class="moderator" role="note">
            {@render content(tableTexts.moderator[currentLanguage.value], message.text)}
          </div>
        {:else}
          {@render content(message.senderName, message.text)}
        {/if}
        {#if message.delivery === "failed"}
          <p class="failed">
            {texts.notDelivered[currentLanguage.value]}
            <button type="button" disabled={isLocked} onclick={() => page.writeAgain(message.id)}>
              {texts.sendAgain[currentLanguage.value]}
            </button>
          </p>
        {/if}
      </li>
    {/each}
    {#if readAlong !== undefined && messages.length > 0 && isRead(messages.at(-1)!) !== readAlong}
      {@render readingLine(readAlong)}
    {/if}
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

  .line {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.8em;
  }

  .line::before,
  .line::after {
    content: "";
    flex: 1;
    border-top: 1px solid var(--line);
  }

  .failed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    color: var(--death);
  }
</style>
