<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import SeatCircle from "./SeatCircle.svelte";
  import { startScreenTexts as texts } from "./startScreenTexts";

  const { onopenroom }: { onopenroom: () => void } = $props();
</script>

<main>
  <div class="table">
    <SeatCircle />
    <h1>Tattlewood</h1>
  </div>
  <p class="purpose">{texts.purpose[currentLanguage.value]}</p>
  <p class="how-it-works">{texts.howItWorks[currentLanguage.value]}</p>
  <button type="button" class="main" onclick={onopenroom}>
    {texts.openRoom[currentLanguage.value]}
  </button>
  <p class="addresses">{texts.addresses[currentLanguage.value]}</p>
</main>

<style>
  main {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 14px;
    min-height: 100vh;
    padding: 64px 24px 24px;
    text-align: center;
  }

  .table {
    position: relative;
    display: grid;
    place-items: center;
    width: min(380px, 52vh, 100vw - 48px);
    aspect-ratio: 1;
    margin-bottom: 14px;
    container-type: inline-size;
  }

  h1 {
    font-size: 15cqi;
  }

  .purpose {
    font-size: 24px;
    line-height: 1.25;
    text-wrap: balance;
  }

  .how-it-works {
    max-width: 30em;
    color: var(--soft);
    text-wrap: balance;
  }

  .addresses {
    max-width: 42em;
    color: var(--soft);
    font-size: 15px;
    text-wrap: balance;
  }
</style>
