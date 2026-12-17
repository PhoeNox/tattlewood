<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { isTurnAddress } from "../../connection/turnRelay";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { rememberedTurnRelay, rememberTurnRelay } from "./turnRelaySetting";
  import { turnRelaySettingsTexts as texts } from "./turnRelaySettingsTexts";

  const remembered = rememberedTurnRelay();
  let url = $state(remembered?.url ?? "");
  let username = $state(remembered?.username ?? "");
  let credential = $state(remembered?.credential ?? "");
  let isSet = $state(remembered !== undefined);
  let outcome = $state<"saved" | "removed" | "notTurn">();

  function save(event: SubmitEvent) {
    event.preventDefault();
    const trimmedUrl = url.trim();
    if (!isTurnAddress(trimmedUrl)) {
      outcome = "notTurn";
      return;
    }
    rememberTurnRelay({ url: trimmedUrl, username, credential });
    isSet = true;
    outcome = "saved";
  }

  function remove() {
    rememberTurnRelay(undefined);
    url = "";
    username = "";
    credential = "";
    isSet = false;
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
  summary {
    font-family: var(--display);
    font-size: 1.2em;
    cursor: pointer;
  }

  summary .soft {
    font-family: var(--text);
    font-size: 0.8em;
  }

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
