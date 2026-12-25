<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { ShownTag } from "./seatLabels";
  import TableDialog from "./TableDialog.svelte";
  import { tagDialogTexts as texts } from "./tagDialogTexts";

  /** Tags to choose from, under a heading of their own. */
  interface OfferedTags {
    title: string;
    tags: readonly { text: string; choose: () => void }[];
  }

  interface Props {
    title: string;
    /** On the Seat already, each in full. */
    tags: readonly ShownTag[];
    /** Names the click on one of them, which takes it away. */
    removeName: (text: string) => string;
    /** A group without tags is left out. */
    offered?: readonly OfferedTags[];
    /** Names the field for a text of one's own. */
    ownLabel: string;
    /** What is typed there and not yet added, to be kept by whoever may close the dialog. */
    draft: string | undefined;
    /** Says who learns of a tag. */
    advice: string;
    /** As of a TableDialog. */
    footer?: Snippet;
    onadd: (text: string) => void;
    onremove: (tag: number) => void;
    /** Also after anything is added or removed here. */
    onclose: () => void;
  }

  let {
    title, tags, removeName, offered = [], ownLabel, draft = $bindable(), advice, footer, onadd,
    onremove, onclose,
  }: Props = $props();
  const id = $props.id();

  const language = $derived(currentLanguage.value);
  const groups = $derived(offered.filter((group) => group.tags.length > 0));

  function finish(change: () => void) {
    change();
    onclose();
  }

  function addOwn(event: SubmitEvent) {
    event.preventDefault();
    const text = (draft ?? "").trim();
    if (text === "") return;
    draft = undefined;
    finish(() => onadd(text));
  }
</script>

<TableDialog {title} {footer} {onclose}>
  {#if tags.length > 0}
    <div role="group" aria-labelledby="{id}-placed">
      <h3 id="{id}-placed">{texts.placed[language]}</h3>
      <div class="tags">
        {#each tags as tag (tag.id)}
          <button
            type="button"
            class="wooden-tag"
            aria-label={removeName(tag.text)}
            onclick={() => finish(() => onremove(tag.id))}
          >
            {tag.text} <span aria-hidden="true">×</span>
          </button>
        {/each}
      </div>
    </div>
  {/if}
  {#each groups as group, index (group.title)}
    <div role="group" aria-labelledby="{id}-{index}">
      <h3 id="{id}-{index}">{group.title}</h3>
      <div class="tags">
        <!-- two may read the same in the language of the page -->
        {#each group.tags as tag, place (place)}
          <button type="button" class="wooden-tag" onclick={() => finish(tag.choose)}>
            {tag.text}
          </button>
        {/each}
      </div>
    </div>
  {/each}
  <form onsubmit={addOwn}>
    <label for="{id}-own">{ownLabel}</label>
    <!-- otherwise the dialog begins at a tag, which the next Enter would take away -->
    <!-- svelte-ignore a11y_autofocus -->
    <input id="{id}-own" type="text" autofocus bind:value={draft} />
    <button type="submit">{texts.add[language]}</button>
  </form>
  <p class="soft">{advice}</p>
</TableDialog>

<style>
  [role="group"] {
    display: grid;
    gap: 8px;
  }

  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
    padding: 2px;
  }

  .tags button {
    padding: 2px 10px;
    text-align: start;
  }

  form {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px 8px;
  }

  label {
    grid-column: 1 / -1;
    color: var(--soft);
    font-size: 15px;
  }
</style>
