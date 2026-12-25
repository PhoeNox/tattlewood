<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { PublicRoleSet } from "../../table/roleView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { shownTeam } from "../table/shownTeam";
  import TeamMark from "../table/TeamMark.svelte";
  import { roleTexts as texts } from "./roleTexts";

  const { roleSet }: { roleSet: PublicRoleSet } = $props();
  const titleId = $props.id();

  const groups = $derived(
    roleSet.roleTypes
      .map((roleType) => ({
        roleType,
        roles: roleSet.roles.filter((role) => role.roleType === roleType.id),
      }))
      .filter(({ roles }) => roles.length > 0),
  );
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.allRoles[currentLanguage.value]}</h2>
  <p class="soft">{textIn(roleSet.name, currentLanguage.value)}</p>
  {#each groups as { roleType, roles } (roleType.id)}
    {@const team = shownTeam(roleSet.teams, roleType.defaultTeam, currentLanguage.value)}
    <h3>
      {textIn(roleType.name, currentLanguage.value)}
      {#if team}
        <span class="team"><TeamMark {team} />{team.name}</span>
      {/if}
    </h3>
    <ul>
      {#each roles as role (role.id)}
        <li>
          <strong>{textIn(role.name, currentLanguage.value)}</strong>
          <span>{textIn(role.ability, currentLanguage.value)}</span>
        </li>
      {/each}
    </ul>
  {/each}
</section>

<style>
  section {
    display: grid;
    gap: 6px;
    overflow-wrap: anywhere;
  }

  h3 {
    margin-top: 12px;
  }

  .team {
    display: inline-flex;
    align-items: baseline;
    gap: 5px;
    color: var(--soft);
    font: 400 15px var(--text);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    padding: 8px 0;
    border-top: 1px solid var(--line);
  }

  li span {
    font-size: 15px;
  }
</style>
