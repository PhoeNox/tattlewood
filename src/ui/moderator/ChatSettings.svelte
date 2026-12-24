<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatSettings, PlayerChatSettings } from "../../content/chatSettings";
  import type { Language } from "../../language";
  import type { ChangeChatSettings } from "../../table/changeChatSettings";
  import { currentLanguage } from "../currentLanguage.svelte";
  import {
    betweenChoiceTexts, chatSettingsTexts as texts, moderatorChoiceTexts, noticedByChoiceTexts,
    openChoiceTexts, publicChoiceTexts, readByChoiceTexts,
  } from "./chatSettingsTexts";

  interface Props {
    settings: ChatSettings;
    onact: (action: ChangeChatSettings) => void;
  }

  const { settings, onact }: Props = $props();

  function change(changed: Partial<ChatSettings>) {
    const next = { ...settings, ...changed };
    onact({ type: "changeChatSettings", settings: next });
  }

  function changePlayers(changed: Partial<PlayerChatSettings>) {
    const players = { ...settings.players, ...changed };
    change({ players });
  }
</script>

{#snippet setting<Choice extends string>(
  label: Record<Language, string>,
  choices: Record<Choice, Record<Language, string>>,
  chosen: Choice,
  choose: (choice: Choice) => void,
)}
  <label>
    {label[currentLanguage.value]}
    <select bind:value={() => chosen, choose}>
      {#each Object.keys(choices) as Choice[] as choice (choice)}
        <option value={choice}>{choices[choice][currentLanguage.value]}</option>
      {/each}
    </select>
  </label>
{/snippet}

<details>
  <summary>{texts.heading[currentLanguage.value]}</summary>
  <div class="choices">
    {@render setting(texts.publicChat, publicChoiceTexts, settings.public,
      (choice) => change({ public: choice }))}
    {@render setting(texts.moderatorChats, moderatorChoiceTexts, settings.moderator,
      (choice) => change({ moderator: choice }))}
    {@render setting(texts.playerChats, betweenChoiceTexts, settings.players.between,
      (choice) => changePlayers({ between: choice }))}
    {@render setting(texts.playerChatsOpen, openChoiceTexts, settings.players.open,
      (choice) => changePlayers({ open: choice }))}
    {@render setting(texts.playerChatsReadBy, readByChoiceTexts, settings.players.readBy,
      (choice) => changePlayers({ readBy: choice }))}
    {@render setting(texts.playerChatsNoticedBy, noticedByChoiceTexts, settings.players.noticedBy,
      (choice) => changePlayers({ noticedBy: choice }))}
  </div>
</details>

<style>
  .choices {
    display: grid;
    gap: 4px;
    margin-top: 10px;
  }

  label {
    display: grid;
    gap: 4px;
  }
</style>
