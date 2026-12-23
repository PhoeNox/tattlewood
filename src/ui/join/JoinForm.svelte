<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { LONGEST_PLAYER_NAME } from "../../session/messages";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  const { onjoin }: { onjoin: (playerName: string) => void } = $props();

  let typedName = $state("");
  const playerName = $derived(typedName.trim());

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (playerName !== "") {
      onjoin(playerName);
    }
  }
</script>

<form onsubmit={submit}>
  <label>
    {texts.name[currentLanguage.value]}
    <input
      type="text"
      bind:value={typedName}
      required
      maxlength={LONGEST_PLAYER_NAME}
      autocomplete="nickname"
    />
  </label>
  <p class="soft">{texts.addresses[currentLanguage.value]}</p>
  <p class="soft">{texts.relays[currentLanguage.value]}</p>
  <button class="main">{texts.join[currentLanguage.value]}</button>
</form>

<style>
  form {
    display: grid;
    gap: 14px;
  }

  button {
    justify-self: start;
  }
</style>
