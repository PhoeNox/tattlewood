<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts" generics="T extends LibraryContent">
  import type { Message } from "../../content/importMessages";
  import type { Library, LibraryContent } from "../../content/library";
  import { textIn, type Text } from "../../content/text";
  import type { FileError } from "../../content/yamlFile";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { fileChoiceTexts as texts } from "./fileChoiceTexts";

  interface Props {
    title: string;
    library: Library<T>;
    contents: T[];
    selectedId: string | undefined;
    onselect: (id: string) => void;
    onlibrarychange: () => void;
  }

  type Outcome =
    | { kind: "imported" | "replaced" | "removed"; name: Text; notice?: Message }
    | { kind: "rejected"; fileName: string; errors: FileError[] };

  const { title, library, contents, selectedId, onselect, onlibrarychange }: Props = $props();
  const groupName = $props.id();

  let outcome = $state.raw<Outcome>();

  async function importFile(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const result = await library.import(file);
    // Without this, choosing the same file again after correcting it would go unnoticed.
    input.value = "";
    if (!result.accepted) {
      outcome = { kind: "rejected", fileName: file.name, errors: result.errors };
      return;
    }
    const { id, name } = result.content;
    const isKnown = contents.some((content) => content.id === id);
    outcome = { kind: isKnown ? "replaced" : "imported", name, notice: result.notice };
    onlibrarychange();
  }

  function remove({ id, name }: T) {
    library.remove(id);
    outcome = { kind: "removed", name };
    onlibrarychange();
  }
</script>

<fieldset>
  <legend>{title}</legend>
  {#if contents.length === 0}
    <p class="soft">{texts.none[currentLanguage.value]}</p>
  {/if}
  <ul>
    {#each contents as content (content.id)}
      {@const name = textIn(content.name, currentLanguage.value)}
      <li>
        <label>
          <input
            type="radio"
            name={groupName}
            checked={content.id === selectedId}
            onchange={() => onselect(content.id)}
          />
          {name}
        </label>
        <button
          type="button"
          aria-label={texts.removeNamed[currentLanguage.value](name)}
          onclick={() => remove(content)}
        >
          {texts.remove[currentLanguage.value]}
        </button>
      </li>
    {/each}
  </ul>

  <label class="import">
    <input type="file" accept=".yaml,.yml,.json" onchange={importFile} />
    {texts.importFile[currentLanguage.value]}
  </label>

  <div role="status">
    {#if outcome?.kind === "rejected"}
      <p class="rejected">{texts.rejected[currentLanguage.value](outcome.fileName)}</p>
      <ol>
        {#each outcome.errors as { line, message }, index (index)}
          <li>
            <strong>{texts.line[currentLanguage.value](line)}</strong>
            {message[currentLanguage.value]}
          </li>
        {/each}
      </ol>
    {:else if outcome}
      <p>
        {texts[outcome.kind][currentLanguage.value](textIn(outcome.name, currentLanguage.value))}
      </p>
      {#if outcome.notice}
        <p>{outcome.notice[currentLanguage.value]}</p>
      {/if}
    {/if}
  </div>
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
    overflow-wrap: anywhere;
  }

  legend {
    padding: 0;
    font: 600 25px/1.1 var(--display);
  }

  ul,
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  ul {
    margin: 10px 0 14px;
  }

  ul li {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    padding: 6px 0;
    border-top: 1px solid var(--line);
  }

  ul label {
    display: flex;
    flex: 1;
    gap: 10px;
    align-items: baseline;
    min-width: 0;
    padding: 5px 0;
    cursor: pointer;
  }

  input[type="radio"] {
    flex: none;
    accent-color: var(--selection);
  }

  .import {
    position: relative;
    display: inline-block;
    padding: 5px 12px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: var(--raised);
    cursor: pointer;
  }

  .import:hover {
    border-color: var(--ink);
  }

  .import:has(:focus-visible) {
    outline: 3px solid var(--selection);
    outline-offset: 2px;
  }

  .import input {
    position: absolute;
    inset: 0;
    width: 100%;
    opacity: 0;
    cursor: pointer;
  }

  [role="status"] {
    margin-top: 14px;
  }

  .rejected {
    margin-bottom: 6px;
    font-weight: 700;
  }

  ol li {
    padding: 6px 0;
    border-top: 1px solid var(--line);
  }

  .soft {
    margin-top: 10px;
    color: var(--soft);
  }
</style>
