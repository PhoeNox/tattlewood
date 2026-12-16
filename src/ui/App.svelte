<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "./currentLanguage.svelte";
  import LanguageSwitch from "./LanguageSwitch.svelte";
  import StartScreen from "./start/StartScreen.svelte";
  import StorageNotice from "./StorageNotice.svelte";

  currentLanguage.restore();

  $effect(() => {
    document.documentElement.lang = currentLanguage.value;
  });
</script>

<header>
  <LanguageSwitch />
</header>
<StartScreen />
<StorageNotice />

<style>
  header {
    position: absolute;
    top: 16px;
    right: 16px;
  }
</style>
