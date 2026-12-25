<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { RoleId } from "../../content/roles";
  import { textIn } from "../../content/text";
  import type { PublicRole, PublicRoleSet } from "../../table/roleView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { roleDialogTexts as texts } from "./roleDialogTexts";
  import RoleDisc from "./RoleDisc.svelte";
  import { rolesByType } from "./rolesByType";
  import TableDialog from "./TableDialog.svelte";
  import { toldByItself } from "./toldRole";

  interface Props {
    title: string;
    roleSet: PublicRoleSet;
    chosen: RoleId | undefined;
    /** Names the choice of no Role. */
    none: string;
    /** Says who learns of the choice. */
    advice: string;
    /** Beside the title, before the search. */
    switcher?: Snippet;
    /** As of a TableDialog. */
    footer?: Snippet;
    /** Undefined for no Role. The dialog closes after it. */
    onchoose: (role: RoleId | undefined) => void;
    onclose: () => void;
  }

  const {
    title, roleSet, chosen, none, advice, switcher, footer, onchoose, onclose,
  }: Props = $props();
  const id = $props.id();
  const discSize = 84;

  let sought = $state("");

  const language = $derived(currentLanguage.value);
  const found = $derived({ ...roleSet, roles: roleSet.roles.filter(isSought) });
  const groups = $derived(rolesByType(found));

  function isSought(role: PublicRole): boolean {
    const name = textIn(role.name, language).toLocaleLowerCase(language);
    const part = sought.trim().toLocaleLowerCase(language);
    return name.includes(part);
  }

  function choose(role: RoleId | undefined) {
    onchoose(role);
    onclose();
  }
</script>

<TableDialog {title} {footer} {onclose}>
  {#snippet tools()}
    {@render switcher?.()}
    <!-- svelte-ignore a11y_autofocus -->
    <input
      type="search"
      aria-label={texts.search[language]}
      placeholder={texts.search[language]}
      autofocus
      bind:value={sought}
    />
  {/snippet}
  <div class="none">
    <button
      type="button"
      class="choice"
      aria-pressed={chosen === undefined}
      onclick={() => choose(undefined)}
    >
      {none}
    </button>
    <p class="soft">{advice}</p>
  </div>
  {#each groups as { roleType, roles } (roleType.id)}
    <section aria-labelledby="{id}-{roleType.id}">
      <h3 id="{id}-{roleType.id}">{textIn(roleType.name, language)}</h3>
      <div class="roles">
        {#each roles as role (role.id)}
          {@const told = toldByItself(role, roleSet, language)}
          <div class="role" style:width="{discSize}px" style:height="{discSize}px">
            <RoleDisc
              label={told.name}
              role={told.name}
              team={told.team}
              told={[told]}
              tipSide="bottom"
              size={discSize}
              isChosen={role.id === chosen}
              onclick={() => choose(role.id)}
            />
          </div>
        {/each}
      </div>
    </section>
  {:else}
    <p>{texts.noneFound[language]}</p>
  {/each}
</TableDialog>

<style>
  input[type="search"] {
    width: 170px;
  }

  section {
    display: grid;
    gap: 8px;
  }

  .roles {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    padding: 2px;
  }

  .none {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
  }
</style>
