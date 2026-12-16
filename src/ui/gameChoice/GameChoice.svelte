<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { browserStorage } from "../../browserStorage";
  import { Library } from "../../content/library";
  import { missingNames } from "../../content/missingNames";
  import { readRoleSet, type RoleSet } from "../../content/roleSet";
  import { readRulebook, type Rulebook } from "../../content/rulebook";
  import { shippedRoleSets, shippedRulebooks } from "../../content/shippedFiles";
  import { textIn } from "../../content/text";
  import { currentLanguage } from "../currentLanguage.svelte";
  import FileChoice from "./FileChoice.svelte";
  import { gameChoiceTexts as texts, missingNameTexts } from "./gameChoiceTexts";

  interface Props {
    /** Called with the pair whenever it changes, and with nothing while none can be played. */
    onchoice?: (pair: { roleSet: RoleSet; rulebook: Rulebook } | undefined) => void;
  }

  const { onchoice }: Props = $props();

  const roleSetLibrary = new Library("roleSet", readRoleSet, shippedRoleSets, browserStorage);
  const rulebookLibrary = new Library("rulebook", readRulebook, shippedRulebooks, browserStorage);

  let roleSets = $state.raw(roleSetLibrary.entries());
  let rulebooks = $state.raw(rulebookLibrary.entries());
  let roleSetId = $state<string>();
  let ownRulebookId = $state<string>();
  let previousRulebookId = $state<string>();

  const roleSet = $derived(roleSets.find(({ content }) => content.id === roleSetId)?.content);
  const rulebook = $derived(
    findRulebook(ownRulebookId)
      ?? findRulebook(roleSet?.recommendedRulebook)
      ?? findRulebook(previousRulebookId),
  );
  const missing = $derived(roleSet && rulebook ? missingNames(roleSet, rulebook) : []);
  const pair = $derived(
    roleSet && rulebook && missing.length === 0 ? { roleSet, rulebook } : undefined,
  );

  $effect(() => onchoice?.(pair));

  function findRulebook(id: string | undefined) {
    return rulebooks.find(({ content }) => content.id === id)?.content;
  }

  function refresh() {
    previousRulebookId = rulebook?.id;
    roleSets = roleSetLibrary.entries();
    rulebooks = rulebookLibrary.entries();
  }

  function selectRoleSet(id: string) {
    previousRulebookId = rulebook?.id;
    ownRulebookId = undefined;
    roleSetId = id;
  }

  function selectRulebook(id: string) {
    ownRulebookId = id;
  }
</script>

<!-- The event tells that another tab has changed the storage. -->
<svelte:window onstorage={refresh} />

<section aria-labelledby="game-choice-title">
  <h1 id="game-choice-title">{texts.title[currentLanguage.value]}</h1>
  <p class="explanation">{texts.explanation[currentLanguage.value]}</p>

  <div class="files">
    <FileChoice
      title={texts.roleSets[currentLanguage.value]}
      library={roleSetLibrary}
      entries={roleSets}
      selectedId={roleSet?.id}
      onselect={selectRoleSet}
      onlibrarychange={refresh}
    />
    <FileChoice
      title={texts.rulebooks[currentLanguage.value]}
      library={rulebookLibrary}
      entries={rulebooks}
      selectedId={rulebook?.id}
      onselect={selectRulebook}
      onlibrarychange={refresh}
    />
  </div>

  <div class="result" role="status">
    {#if roleSet && rulebook}
      {@const roleSetName = textIn(roleSet.name, currentLanguage.value)}
      {@const rulebookName = textIn(rulebook.name, currentLanguage.value)}
      {#if pair}
        <p>{texts.chosen[currentLanguage.value](roleSetName, rulebookName)}</p>
      {:else}
        <p>{texts.doNotFit[currentLanguage.value](roleSetName, rulebookName)}</p>
        <ul>
          {#each missing as { kind, id } (`${kind} ${id}`)}
            <li>{missingNameTexts[kind][currentLanguage.value](id)}</li>
          {/each}
        </ul>
      {/if}
    {:else}
      <p>{texts.chooseBoth[currentLanguage.value]}</p>
    {/if}
  </div>
</section>

<style>
  section {
    display: grid;
    gap: 20px;
    max-width: 960px;
    margin: 0 auto;
    padding: 72px 24px 24px;
  }

  h1 {
    font-size: 40px;
  }

  .explanation {
    color: var(--soft);
  }

  .files {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
    gap: 32px;
  }

  .result {
    padding-top: 14px;
    border-top: 3px solid var(--line);
    font-size: 20px;
    overflow-wrap: anywhere;
  }

  ul {
    margin: 6px 0 0;
    padding-left: 1.2em;
  }
</style>
