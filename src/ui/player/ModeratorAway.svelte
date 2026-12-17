<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { moderatorAwayTexts as texts } from "./moderatorAwayTexts";
</script>

<p role="status">{texts.away[currentLanguage.value]}</p>

<style>
  p {
    padding: 8px 12px;
    border-radius: 8px;
    background: var(--lantern);
    color: var(--lantern-ink);
  }
</style>
