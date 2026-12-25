<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { RoleId } from "../../content/roles";
  import type { RoleSet } from "../../content/roleSet";
  import type { Rulebook } from "../../content/rulebook";
  import type { Seat } from "../../table/game";
  import type { IdentityField } from "../../table/identity";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { publicRoleSet } from "../../table/roleView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import RoleDialog from "../table/RoleDialog.svelte";
  import { seatRoleDialogTexts as texts } from "./seatRoleDialogTexts";

  interface Props {
    seat: Seat;
    rulebook: Rulebook;
    roleSet: RoleSet;
    rolesShown: boolean;
    onact: (action: ModeratorAction) => void;
    onclose: () => void;
  }

  const { seat, rulebook, roleSet, rolesShown, onact, onclose }: Props = $props();
  const fields = ["trueRole", "believedRole"] as const satisfies IdentityField[];

  let field = $state<typeof fields[number]>("trueRole");

  const language = $derived(currentLanguage.value);
  const choice = $derived(publicRoleSet(roleSet, rulebook));
  const none = $derived(
    texts[field === "believedRole" && !rolesShown ? "likeTrueRole" : "none"][language],
  );
  const advice = $derived.by(() => {
    if (!rolesShown) return texts.secretUntilShown[language];
    return field === "trueRole"
      ? texts.staysSecret[language]
      : texts.seenAtOnce[language](seat.playerName);
  });

  function choose(role: RoleId | undefined) {
    onact({ type: "changeIdentity", seat: seat.id, field, value: role });
  }
</script>

<RoleDialog
  title={texts.title[language](seat.playerName)}
  roleSet={choice}
  chosen={seat[field]}
  {none}
  {advice}
  onchoose={choose}
  {onclose}
>
  {#snippet switcher()}
    <div>
      {#each fields as other (other)}
        <button
          type="button"
          class="choice"
          aria-pressed={other === field}
          onclick={() => (field = other)}
        >
          {texts[other][language]}
        </button>
      {/each}
    </div>
  {/snippet}
</RoleDialog>

<style>
  div {
    display: flex;
  }

  button:first-child {
    border-radius: 5px 0 0 5px;
  }

  button:last-child {
    border-radius: 0 5px 5px 0;
  }
</style>
