<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { roomInOtherTabTexts as texts } from "./roomInOtherTabTexts";
</script>

<main class="message-screen">
  <h1>{texts.heading[currentLanguage.value]}</h1>
  <p>{texts.advice[currentLanguage.value]}</p>
</main>
