<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { invitationPanelTexts as texts } from "./invitationPanelTexts";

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
  <p class="soft advice">{texts.invitationAdvice[currentLanguage.value]}</p>
  <input type="text" bind:this={field} value={invitation} readonly aria-labelledby={headingId} />
  <button type="button" onclick={copy}>{texts.copy[currentLanguage.value]}</button>
  <p role="status">{outcome === undefined ? "" : texts[outcome][currentLanguage.value]}</p>
</section>

<style>
  section {
    display: grid;
    gap: 10px;
  }

  /* In a low middle of the table, only what is needed to invite, in one line. */
  @container (height < 420px) {
    section {
      grid-template-columns: 1fr auto;
      gap: 4px 6px;
    }

    h2 {
      position: absolute;
      clip-path: inset(50%);
    }

    .advice {
      display: none;
    }

    [role="status"] {
      grid-column: 1 / -1;
    }
  }
</style>
