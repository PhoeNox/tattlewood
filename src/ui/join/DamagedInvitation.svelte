<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";
</script>

<main class="message-screen">
  <h1>{texts.damagedHeading[currentLanguage.value]}</h1>
  <p>{texts.damagedAdvice[currentLanguage.value]}</p>
</main>
