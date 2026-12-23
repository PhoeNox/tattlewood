<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { untrack } from "svelte";
  import type { Role, RoleId } from "../../content/roles";
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import { textIn } from "../../content/text";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { roleTypeCounts } from "../../table/roleCounts";
  import { ignoringRepeats, repeatable } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { roleSetupTexts as texts } from "./roleSetupTexts";

  interface Props {
    rulebook: Rulebook;
    roleSet: RoleSet;
    seatCount: number;
    /** The True Roles on the Seats. */
    dealtRoles: readonly RoleId[];
    onact: (action: ModeratorAction) => void;
  }

  const { rulebook, roleSet, seatCount, dealtRoles, onact }: Props = $props();
  const titleId = $props.id();

  /**
   * A Role chosen several times stands here several times. After a reload the dealt Roles are all
   * that is left of the choice.
   */
  let chosen = $state<RoleId[]>(untrack(() => [...dealtRoles]));

  const isDealt = $derived(dealtRoles.length > 0);
  const counts = $derived(roleTypeCounts(rulebook, roleSet, seatCount, chosen));

  function rolesOf(roleType: string): Role[] {
    return roleSet.roles.filter((role) => role.roleType === roleType);
  }

  function countOf(role: RoleId): number {
    return chosen.filter((other) => other === role).length;
  }

  const deal = ignoringRepeats(() => onact({ type: "dealRoles", roles: [...chosen] }));

  function removeOne(role: RoleId) {
    const index = chosen.indexOf(role);
    if (index !== -1) {
      chosen = chosen.toSpliced(index, 1);
    }
  }
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.title[currentLanguage.value]}</h2>
  <p class="soft">{texts.explanation[currentLanguage.value]}</p>
  {#each counts as count (count.roleType.id)}
    <div class="role-type">
      <h3>{textIn(count.roleType.name, currentLanguage.value)}</h3>
      <p class="soft">{texts.counts[currentLanguage.value](count.chosen, count.suggested)}</p>
      <ul>
        {#each rolesOf(count.roleType.id) as role (role.id)}
          {@const name = textIn(role.name, currentLanguage.value)}
          {@const roleCount = countOf(role.id)}
          <li>
            <span class="name">{name}</span>
            <button
              type="button"
              aria-label={texts.oneFewer[currentLanguage.value](name)}
              {...repeatable}
              disabled={roleCount === 0}
              onclick={() => removeOne(role.id)}
            >
              −
            </button>
            <span class="count">{roleCount}</span>
            <button
              type="button"
              aria-label={texts.oneMore[currentLanguage.value](name)}
              {...repeatable}
              onclick={() => (chosen = [...chosen, role.id])}
            >
              +
            </button>
          </li>
        {/each}
      </ul>
    </div>
  {/each}
  <p>{texts.total[currentLanguage.value](chosen.length, seatCount)}</p>
  <p class="soft">{texts.dealAdvice[currentLanguage.value]}</p>
  <button
    type="button"
    class:main={!isDealt}
    disabled={chosen.length === 0}
    onclick={deal}
  >
    {texts[isDealt ? "dealAgain" : "deal"][currentLanguage.value]}
  </button>
  {#if isDealt}
    <p class="soft">{texts.showAdvice[currentLanguage.value]}</p>
    <button type="button" class="main" onclick={() => onact({ type: "showRoles" })}>
      {texts.show[currentLanguage.value]}
    </button>
  {/if}
</section>

<style>
  section {
    display: grid;
    gap: 12px;
    overflow-wrap: anywhere;
  }

  section > button {
    justify-self: start;
  }

  .role-type {
    display: grid;
    gap: 4px;
  }

  ul {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 1fr auto 2.2em auto;
    gap: 6px;
    align-items: center;
  }

  li button {
    min-width: 2.2em;
    padding: 1px 8px;
  }

  .count {
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
</style>
