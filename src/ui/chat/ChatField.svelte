<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { LONGEST_CHAT_TEXT } from "../../chat/chatText";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { chatTexts as texts } from "./chatTexts";

  interface Props {
    /** Why nothing can be sent now; what was typed stays. */
    lockReason: string | undefined;
    onsend: (text: string) => void;
    /** Handed out, so that the field can be given the focus. */
    textarea?: HTMLTextAreaElement;
  }

  let { lockReason, onsend, textarea = $bindable() }: Props = $props();
  const reasonId = $props.id();

  let typed = $state("");
  const isLocked = $derived(lockReason !== undefined);
  const isEmpty = $derived(typed.trim() === "");

  function send(event: Event) {
    event.preventDefault();
    if (isLocked || isEmpty) return;
    onsend(typed);
    typed = "";
  }

  /**
   * Enter also confirms a word in an input method, such as one for Japanese. Safari says so only by
   * the key code, because it ends the composition before that key.
   */
  function confirmsWord({ isComposing, keyCode }: KeyboardEvent) {
    return isComposing || keyCode === 229;
  }

  function sendOnEnter(event: KeyboardEvent) {
    if (event.key === "Enter" && !event.shiftKey && !confirmsWord(event)) send(event);
  }
</script>

<form onsubmit={send}>
  {#if lockReason !== undefined}
    <p id={reasonId} class="soft">{lockReason}</p>
  {/if}
  <textarea
    bind:this={textarea}
    rows="2"
    aria-label={texts.message[currentLanguage.value]}
    aria-describedby={isLocked ? reasonId : undefined}
    placeholder={texts.message[currentLanguage.value]}
    maxlength={LONGEST_CHAT_TEXT}
    readonly={isLocked}
    bind:value={typed}
    onkeydown={sendOnEnter}
  ></textarea>
  <button disabled={isLocked || isEmpty}>{texts.send[currentLanguage.value]}</button>
</form>

<style>
  form {
    display: grid;
    gap: 8px;
  }

  textarea {
    resize: vertical;
  }

  textarea:read-only {
    opacity: 0.45;
  }

  button {
    justify-self: end;
  }
</style>
