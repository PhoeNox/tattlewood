<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import { textIn, type Text } from "../../content/text";
  import type { Seat } from "../../table/game";
  import type { IdentityField } from "../../table/identity";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { seatIdentityTexts as texts } from "./seatIdentityTexts";

  interface Props {
    seat: Seat;
    rulebook: Rulebook;
    roleSet: RoleSet;
    rolesShown: boolean;
    onact: (action: ModeratorAction) => void;
  }

  const { seat, rulebook, roleSet, rolesShown, onact }: Props = $props();
  const fieldId = $props.id();

  const trueRole = $derived(roleSet.roles.find((role) => role.id === seat.trueRole));

  function change(field: IdentityField, choice: string) {
    const value = choice === "" ? undefined : choice;
    onact({ type: "changeIdentity", seat: seat.id, field, value });
  }
</script>

{#snippet choice(
  field: IdentityField,
  label: string,
  options: readonly { id: string; name: Text }[],
  empty: string,
)}
  <label for="{fieldId}-{field}">{label}</label>
  <select
    id="{fieldId}-{field}"
    value={seat[field] ?? ""}
    onchange={(event) => change(field, event.currentTarget.value)}
  >
    <option value="">{empty}</option>
    {#each options as { id, name } (id)}
      <option value={id}>{textIn(name, currentLanguage.value)}</option>
    {/each}
  </select>
{/snippet}

<section>
  <h3>{texts.title[currentLanguage.value]}</h3>
  {#if trueRole}
    <p>
      <strong>{textIn(trueRole.name, currentLanguage.value)}:</strong>
      {textIn(trueRole.ability, currentLanguage.value)}
    </p>
    {#if trueRole.hint}
      <p class="soft">{textIn(trueRole.hint, currentLanguage.value)}</p>
    {/if}
  {/if}
  <div class="choices">
    {@render choice(
      "trueRole", texts.trueRole[currentLanguage.value], roleSet.roles,
      texts.none[currentLanguage.value],
    )}
    {@render choice(
      "team", texts.team[currentLanguage.value], rulebook.teams, texts.none[currentLanguage.value],
    )}
    {@render choice(
      "believedRole", texts.believedRole[currentLanguage.value](seat.playerName), roleSet.roles,
      texts[rolesShown ? "none" : "likeTrueRole"][currentLanguage.value],
    )}
    {@render choice(
      "believedTeam", texts.believedTeam[currentLanguage.value](seat.playerName), rulebook.teams,
      texts[rolesShown ? "none" : "likeRole"][currentLanguage.value],
    )}
  </div>
  <p class="soft">
    {texts[rolesShown ? "secretTruth" : "secretUntilShown"][currentLanguage.value]}
  </p>
</section>

<style>
  section {
    display: grid;
    gap: 8px;
  }

  .choices {
    display: grid;
    gap: 2px;
  }

  label {
    margin-top: 6px;
    color: var(--soft);
    font-size: 15px;
  }
</style>
