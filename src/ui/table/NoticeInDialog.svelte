<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<!--
  Announces to a screen reader what comes while a modal dialog is open, which makes the notice over
  the table inert. That one has announced by itself what was there before.
-->
<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { pageNotice } from "./pageNotice.svelte";
  import { tableNoticeTexts as texts } from "./tableNoticeTexts";

  const page = pageNotice();
  const before = page.current;
  const notice = $derived(page.current === before ? undefined : page.current);
</script>

<div class="visually-hidden" aria-live="polite">
  {#if notice}
    <p>{texts[notice.kind][currentLanguage.value]}</p>
    <p>{notice.message}</p>
  {/if}
</div>
