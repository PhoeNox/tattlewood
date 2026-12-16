<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { moderatorScreenTexts as texts } from "./moderatorScreenTexts";

  const { invitation }: { invitation: string } = $props();

  const headingId = $props.id();
  let field: HTMLInputElement;
  let outcome = $state<"copied" | "notCopied">();

  async function copy() {
    try {
      await navigator.clipboard.writeText(invitation);
      outcome = "copied";
    } catch {
      field.select();
      outcome = "notCopied";
    }
  }
</script>

<section>
  <h2 id={headingId}>{texts.invitation[currentLanguage.value]}</h2>
  <p class="soft">{texts.invitationAdvice[currentLanguage.value]}</p>
  <input type="text" bind:this={field} value={invitation} readonly aria-labelledby={headingId} />
  <button type="button" class="main" onclick={copy}>{texts.copy[currentLanguage.value]}</button>
  <p role="status">{outcome === undefined ? "" : texts[outcome][currentLanguage.value]}</p>
</section>

<style>
  section {
    display: grid;
    gap: 10px;
  }

  button {
    justify-self: start;
  }
</style>
