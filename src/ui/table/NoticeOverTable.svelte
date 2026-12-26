<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<!-- What everyone is told for a moment, with a tone, whatever else their page shows. -->
<script lang="ts">
  import { playTone } from "../../media/tone";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { pageNotice } from "./pageNotice.svelte";
  import { noticeText } from "./tableNoticeTexts";

  const page = pageNotice();
  const notice = $derived(page.current);
</script>

<!-- There all the time, because a screen reader announces only what changes in it. -->
<div aria-live="polite">
  {#key notice}
    {#if notice}
      {@const { headline, message } = noticeText(notice, currentLanguage.value)}
      <section
        popover="manual"
        {@attach (box: HTMLElement) => box.showPopover()}
        {@attach playTone}
      >
        <strong>{headline}</strong>
        {#if message !== ""}
          <p>{message}</p>
        {/if}
      </section>
    {/if}
  {/key}
</div>

<style>
  /* Takes no row of the page. */
  div {
    position: absolute;
  }

  /* A popover, because it has to lie over an open dialog as well. */
  section {
    position: fixed;
    inset: 84px auto auto 50%;
    width: max-content;
    max-width: min(460px, 60vw);
    margin: 0;
    padding: 14px 24px 16px;
    border: 1px solid var(--edge);
    border-radius: 12px;
    background: var(--raised);
    box-shadow: var(--lying-over);
    color: var(--ink);
    text-align: center;
    text-wrap: balance;
    translate: -50%;
    pointer-events: none;
  }

  strong {
    font: 600 30px/1.1 var(--display);
  }

  p {
    margin-top: 4px;
    font-size: 19px;
    overflow-wrap: anywhere;
  }

  @media (prefers-reduced-motion: no-preference) {
    section {
      transition: opacity 0.25s;
    }

    @starting-style {
      section:popover-open {
        opacity: 0;
      }
    }
  }
</style>
