<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import { droppingDoubleClicks } from "../clickGuards";
  import { closingOnClickBeside } from "../closingOnClickBeside";
  import { closingOnEscape } from "../closingOnEscape";

  interface Props {
    title: string;
    /** Beside the title. */
    tools?: Snippet;
    children: Snippet;
    /** In a strip at the lower edge, which stays in sight while the rest scrolls. */
    footer?: Snippet;
    /** Escape or a click beside it; takes the dialog away, as does a choice made in it. */
    onclose: () => void;
  }

  const { title, tools, children, footer, onclose }: Props = $props();
  const titleId = $props.id();

  let dialog: HTMLDialogElement;

  $effect(() => closingOnEscape(onclose));
  // its content fills it, so what is clicked of the dialog itself lies beside it
  $effect(() => closingOnClickBeside((target) => target === dialog, onclose));

  /** Until it is taken away, which gives the focus back to where it was opened. */
  function openModally() {
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => opener?.focus();
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={titleId}
  {onclose}
  {@attach openModally}
  {@attach droppingDoubleClicks}
>
  <div>
    <header>
      <h2 id={titleId}>{title}</h2>
      {@render tools?.()}
    </header>
    {@render children()}
    {#if footer}
      <footer>{@render footer()}</footer>
    {/if}
  </div>
</dialog>

<style>
  /* At a fixed height, so that it does not jump while a search shortens it. */
  dialog {
    width: min(760px, 94vw);
    max-width: none;
    max-height: none;
    margin: 4vh auto auto;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--panel);
    box-shadow: var(--lying-over);
    color: var(--ink);
  }

  dialog::backdrop {
    background: #0a0d0a99;
  }

  div {
    display: grid;
    gap: 12px;
    max-height: 92vh;
    padding: 18px 20px 20px;
    overflow: hidden auto;
    overflow-wrap: anywhere;
    scrollbar-width: thin;
  }

  div:has(> footer) {
    padding-bottom: 0;
    scroll-padding-bottom: 56px;
  }

  /* Also kept free while empty, so that nothing moves as something appears in it. */
  footer {
    position: sticky;
    bottom: 0;
    display: grid;
    place-content: center;
    height: 56px;
    background: var(--panel);
    text-align: center;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
  }

  h2 {
    flex: 1;
    min-width: 8em;
    font-size: 25px;
  }
</style>
