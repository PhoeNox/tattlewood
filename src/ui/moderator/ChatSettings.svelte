<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ChatSettings, PlayerChatSettings } from "../../content/chatSettings";
  import type { ChangeChatSettings } from "../../table/changeChatSettings";
  import { currentLanguage } from "../currentLanguage.svelte";
  import {
    betweenChoiceTexts, chatSettingsTexts as texts, moderatorChoiceTexts, openChoiceTexts,
    publicChoiceTexts, readByChoiceTexts,
  } from "./chatSettingsTexts";

  interface Props {
    settings: ChatSettings;
    onact: (action: ChangeChatSettings) => void;
  }

  const { settings, onact }: Props = $props();
  const fieldId = $props.id();

  const publicChoices: readonly ChatSettings["public"][] = ["none", "byDay", "always"];
  const moderatorChoices: readonly ChatSettings["moderator"][] = ["none", "always"];
  const betweenChoices: readonly PlayerChatSettings["between"][] = [
    "nobody", "neighbours", "everyone",
  ];
  const openChoices: readonly PlayerChatSettings["open"][] = ["byDay", "always"];
  const readByChoices: readonly PlayerChatSettings["readBy"][] = ["theTwo", "moderatorToo"];

  function change(changed: Partial<ChatSettings>) {
    const next = { ...settings, ...changed };
    onact({ type: "changeChatSettings", settings: next });
  }

  function changePlayers(changed: Partial<PlayerChatSettings>) {
    const players = { ...settings.players, ...changed };
    change({ players });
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
    <label for="{fieldId}-between">{texts.playerChats[currentLanguage.value]}</label>
    <select
      id="{fieldId}-between"
      bind:value={() => settings.players.between, (choice) => changePlayers({ between: choice })}
    >
      {#each betweenChoices as choice (choice)}
        <option value={choice}>{betweenChoiceTexts[choice][currentLanguage.value]}</option>
      {/each}
    </select>
    <label for="{fieldId}-open">{texts.playerChatsOpen[currentLanguage.value]}</label>
    <select
      id="{fieldId}-open"
      bind:value={() => settings.players.open, (choice) => changePlayers({ open: choice })}
    >
      {#each openChoices as choice (choice)}
        <option value={choice}>{openChoiceTexts[choice][currentLanguage.value]}</option>
      {/each}
    </select>
    <label for="{fieldId}-readBy">{texts.playerChatsReadBy[currentLanguage.value]}</label>
    <select
      id="{fieldId}-readBy"
      bind:value={() => settings.players.readBy, (choice) => changePlayers({ readBy: choice })}
    >
      {#each readByChoices as choice (choice)}
        <option value={choice}>{readByChoiceTexts[choice][currentLanguage.value]}</option>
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
