<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { moderatorAwayTexts as texts } from "./moderatorAwayTexts";
</script>

<p class="notice" role="status">{texts.away[currentLanguage.value]}</p>
