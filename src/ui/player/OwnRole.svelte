<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { PublicRoleSet } from "../../table/roleView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nameOf } from "../table/nameOf";
  import { shownTeam } from "../table/shownTeam";
  import TeamMark from "../table/TeamMark.svelte";
  import { roleTexts as texts } from "../table/roleTexts";

  interface Props {
    roleSet: PublicRoleSet;
    believedRole: string | undefined;
    believedTeam: string | undefined;
  }

  const { roleSet, believedRole, believedTeam }: Props = $props();
  const titleId = $props.id();

  const role = $derived(roleSet.roles.find((other) => other.id === believedRole));
  const team = $derived(shownTeam(roleSet.teams, believedTeam, currentLanguage.value));
</script>

{#snippet mark()}
  {#if team}
    <TeamMark {team} />
  {/if}
{/snippet}

<section aria-labelledby={titleId}>
  <p id={titleId} class="soft">{texts.yourRole[currentLanguage.value]}</p>
  {#if role}
    {@const roleType = nameOf(roleSet.roleTypes, role.roleType, currentLanguage.value) ?? ""}
    <h2>{textIn(role.name, currentLanguage.value)}</h2>
    <p>
      {@render mark()}
      {texts.teamAndType[currentLanguage.value](team?.name ?? "–", roleType)}
    </p>
    <p class="ability">{textIn(role.ability, currentLanguage.value)}</p>
  {:else}
    <h2>{texts.noRole[currentLanguage.value]}</h2>
    {#if team}
      <p>
        {@render mark()}
        {texts.team[currentLanguage.value](team.name)}
      </p>
    {/if}
  {/if}
</section>

<style>
  section {
    display: grid;
    gap: 6px;
    overflow-wrap: anywhere;
  }

  .ability {
    margin-top: 4px;
  }
</style>
