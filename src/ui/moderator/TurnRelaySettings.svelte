<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { isTurnAddress } from "../../connection/turnRelay";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { turnRelaySetting } from "./turnRelaySetting";
  import { turnRelaySettingsTexts as texts } from "./turnRelaySettingsTexts";

  // what is entered here and its outcome give way to a relay set in another tab
  let url = $derived($turnRelaySetting?.url ?? "");
  let username = $derived($turnRelaySetting?.username ?? "");
  let credential = $derived($turnRelaySetting?.credential ?? "");
  const isSet = $derived($turnRelaySetting !== undefined);
  let outcome = $derived.by<"saved" | "removed" | "notTurn" | undefined>(() => {
    void $turnRelaySetting;
    return undefined;
  });

  function save(event: SubmitEvent) {
    event.preventDefault();
    const trimmedUrl = url.trim();
    if (!isTurnAddress(trimmedUrl)) {
      outcome = "notTurn";
      return;
    }
    turnRelaySetting.set({ url: trimmedUrl, username, credential });
    outcome = "saved";
  }

  function remove() {
    turnRelaySetting.set(undefined);
    outcome = "removed";
  }
</script>

<details>
  <summary>
    <span>{texts.heading[currentLanguage.value]}</span>
    <span class="soft">{texts[isSet ? "set" : "none"][currentLanguage.value]}</span>
  </summary>
  <form onsubmit={save}>
    <p class="soft">{texts.purpose[currentLanguage.value]}</p>
    <label>
      {texts.url[currentLanguage.value]}
      <input type="text" bind:value={url} required placeholder="turn:relay.example.org:3478" />
    </label>
    <label>
      {texts.username[currentLanguage.value]}
      <input type="text" bind:value={username} required autocomplete="off" />
    </label>
    <label>
      {texts.credential[currentLanguage.value]}
      <input type="password" bind:value={credential} required autocomplete="off" />
    </label>
    <div class="actions">
      <button class="main">{texts.save[currentLanguage.value]}</button>
      <button type="button" onclick={remove} disabled={!isSet}>
        {texts.remove[currentLanguage.value]}
      </button>
    </div>
    <p role="status">{outcome === undefined ? "" : texts[outcome][currentLanguage.value]}</p>
  </form>
</details>

<style>
  form {
    display: grid;
    gap: 10px;
    margin-top: 10px;
  }

  label {
    display: grid;
    gap: 4px;
  }

  .actions {
    display: flex;
    gap: 10px;
  }
</style>
