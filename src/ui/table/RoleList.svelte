<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { RoleId } from "../../content/roles";
  import type { PublicRoleSet } from "../../table/roleView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { roleListTexts as texts } from "./roleListTexts";
  import { rolesByType } from "./rolesByType";
  import { roleTexts } from "./roleTexts";
  import { shownTeam } from "./shownTeam";
  import TeamMark from "./TeamMark.svelte";

  interface Props {
    roleSet: PublicRoleSet;
    /** The Role of the one who reads, marked among the others. */
    own?: RoleId;
  }

  const { roleSet, own }: Props = $props();
  const titleId = $props.id();

  const groups = $derived(rolesByType(roleSet));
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
        <li class:own={role.id === own}>
          <p>
            <strong>{textIn(role.name, currentLanguage.value)}</strong>
            {#if role.id === own}
              <span class="soft">{roleTexts.yourRole[currentLanguage.value]}</span>
            {/if}
          </p>
          <span class="ability">{textIn(role.ability, currentLanguage.value)}</span>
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

  .own {
    padding-inline: 8px;
    border-radius: 4px;
    box-shadow: inset 0 0 0 2px var(--selection);
  }

  .ability {
    font-size: 15px;
  }
</style>
