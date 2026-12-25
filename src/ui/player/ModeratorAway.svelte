<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { moderatorAwayTexts as texts } from "./moderatorAwayTexts";
</script>

<p role="status">{texts.away[currentLanguage.value]}</p>

<style>
  p {
    padding: 10px 12px;
    border-left: 3px solid var(--ink);
    background: var(--raised);
  }
</style>
