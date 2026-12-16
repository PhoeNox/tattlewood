<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { browserStorage } from "../browserStorage";
  import { currentLanguage } from "./currentLanguage.svelte";
  import { storageNoticeTexts as texts } from "./storageNoticeTexts";

  const { trouble } = browserStorage;
</script>

<div role="status">
  {#if $trouble}
    <p>{texts[$trouble][currentLanguage.value]}</p>
  {/if}
</div>

<style>
  div {
    position: sticky;
    bottom: 0;
    z-index: 1;
  }

  p {
    padding: 10px 24px;
    border-top: 3px solid var(--lantern);
    background: var(--raised);
    text-align: center;
    text-wrap: balance;
  }
</style>
