<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import { droppingDoubleClicks } from "../clickGuards";
  import { lyingOver } from "../lyingOver";
  import NoticeInDialog from "./NoticeInDialog.svelte";
  import ScrollingBox from "./ScrollingBox.svelte";

  interface Props {
    title: string;
    /** Beside the title. */
    tools?: Snippet;
    children: Snippet;
    /** Takes the dialog away, as does a choice made in it. */
    onclose: () => void;
  }

  const { title, tools, children, onclose }: Props = $props();
  const titleId = $props.id();

  let dialog: HTMLDialogElement;

  const overThePage = lyingOver({ close: () => onclose() });

  function openModally() {
    dialog.showModal();
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={titleId}
  {onclose}
  {@attach openModally}
  {@attach droppingDoubleClicks}
>
  <!-- Ahead of the rest, since below it would stick out and give the dialog a scrollbar. -->
  <NoticeInDialog />
  <!-- This fills the dialog, so what is clicked of the dialog itself lies beside it. -->
  <ScrollingBox {@attach overThePage}>
    <div>
      <header>
        <h2 id={titleId}>{title}</h2>
        {@render tools?.()}
      </header>
      {@render children()}
    </div>
  </ScrollingBox>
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
    padding: 18px 20px 20px;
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
