<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import LanguageSwitch from "./LanguageSwitch.svelte";
</script>

<header>
  <LanguageSwitch />
</header>

<style>
  header {
    position: fixed;
    z-index: 1;
    top: 16px;
    right: 16px;
  }
</style>
