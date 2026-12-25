<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Role, RoleId } from "../../content/roles";
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import { textIn } from "../../content/text";
  import { roleTypeCounts } from "../../table/roleCounts";
  import { repeatable } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { roleSetupTexts as texts } from "./roleSetupTexts";

  interface Props {
    rulebook: Rulebook;
    roleSet: RoleSet;
    seatCount: number;
    /** A Role chosen several times stands here several times. */
    chosen: readonly RoleId[];
  }

  let { rulebook, roleSet, seatCount, chosen = $bindable() }: Props = $props();
  const titleId = $props.id();

  const counts = $derived(roleTypeCounts(rulebook, roleSet, seatCount, chosen));

  function rolesOf(roleType: string): Role[] {
    return roleSet.roles.filter((role) => role.roleType === roleType);
  }

  function countOf(role: RoleId): number {
    return chosen.filter((other) => other === role).length;
  }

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
  <p class="soft">
    {texts.dealAdvice[currentLanguage.value]}
    {texts.showAdvice[currentLanguage.value]}
  </p>
</section>

<style>
  section {
    display: grid;
    gap: 12px;
    overflow-wrap: anywhere;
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
