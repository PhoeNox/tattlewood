<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatSettings } from "../../content/chatSettings";
  import type { ChangeChatSettings } from "../../table/changeChatSettings";
  import { currentLanguage } from "../currentLanguage.svelte";
  import {
    chatSettingsTexts as texts, moderatorChoiceTexts, publicChoiceTexts,
  } from "./chatSettingsTexts";

  interface Props {
    settings: ChatSettings;
    onact: (action: ChangeChatSettings) => void;
  }

  const { settings, onact }: Props = $props();
  const fieldId = $props.id();

  const publicChoices: readonly ChatSettings["public"][] = ["none", "byDay", "always"];
  const moderatorChoices: readonly ChatSettings["moderator"][] = ["none", "always"];

  function change(changed: Partial<ChatSettings>) {
    const next = { ...settings, ...changed };
    onact({ type: "changeChatSettings", settings: next });
  }
</script>

<details>
  <summary>{texts.heading[currentLanguage.value]}</summary>
  <div class="choices">
    <label for="{fieldId}-public">{texts.publicChat[currentLanguage.value]}</label>
    <select
      id="{fieldId}-public"
      bind:value={() => settings.public, (choice) => change({ public: choice })}
    >
      {#each publicChoices as choice (choice)}
        <option value={choice}>{publicChoiceTexts[choice][currentLanguage.value]}</option>
      {/each}
    </select>
    <label for="{fieldId}-moderator">{texts.moderatorChats[currentLanguage.value]}</label>
    <select
      id="{fieldId}-moderator"
      bind:value={() => settings.moderator, (choice) => change({ moderator: choice })}
    >
      {#each moderatorChoices as choice (choice)}
        <option value={choice}>{moderatorChoiceTexts[choice][currentLanguage.value]}</option>
      {/each}
    </select>
  </div>
</details>

<style>
  .choices {
    display: grid;
    gap: 4px;
    margin-top: 10px;
  }
</style>
