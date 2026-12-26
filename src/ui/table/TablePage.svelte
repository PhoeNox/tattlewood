<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import { droppingDoubleClicks } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { standingInForFocus } from "../focusReturn";
  import TalkNotices from "../talk/TalkNotices.svelte";
  import MediaControls from "./MediaControls.svelte";
  import { providePageSheets } from "./pageSheets.svelte";
  import { providePageShortcuts } from "./shortcuts.svelte";
  import { shortcutTexts } from "./shortcutTexts";
  import TableMenu from "./TableMenu.svelte";
  import TableSound from "./TableSound.svelte";

  interface Props {
    mesh: MediaMesh;
    /** Elements of the class "notice"; as long as there is one, the table makes room for it. */
    notices: Snippet;
    /** The sections of the menu. */
    menu: Snippet;
    /** The table, or whatever a screen shows in its place. */
    children: Snippet;
    /** Of a Player: the button that moves their hand, which is there only while they can. */
    ownHandButton?: () => HTMLButtonElement | undefined;
  }

  const { mesh, notices, menu, children, ownHandButton }: Props = $props();
  const { others } = $derived(mesh);
  const sheets = providePageSheets();
  const shortcuts = providePageShortcuts();

  $effect(() => {
    if (ownHandButton === undefined) return;
    return shortcuts.offer(() => [
      { id: "hand", label: shortcutTexts.hand[currentLanguage.value], button: ownHandButton },
    ]);
  });
</script>

<svelte:window onkeydown={shortcuts.press} onpointerdowncapture={shortcuts.notePointer} />

<div class="page" {@attach standingInForFocus()}>
  <header>
    <!-- What it tells of the devices comes last, as the longest and the least urgent. -->
    <div class="notices">
      <TableSound others={$others} />
      <div class="screen-notices" {@attach droppingDoubleClicks}>{@render notices()}</div>
      <MediaControls {mesh}>
        <TableMenu>{@render menu()}</TableMenu>
      </MediaControls>
    </div>
    <div class="talk-notices"><TalkNotices /></div>
  </header>
  <div class="content" {@attach droppingDoubleClicks}>
    {@render children()}
    {#each sheets.shown as sheet (sheet)}
      {@render sheet()}
    {/each}
  </div>
</div>

<style>
  /* The two sizes are what the controls need of the upper edge of the window. */
  .page {
    --controls-height: 62px;
    --controls-width: 172px;

    display: grid;
    grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
    height: 100vh;
  }

  header {
    position: relative;
    z-index: 1;
  }

  .notices:has(:global(.notice)),
  .screen-notices:has(:global(.notice)) {
    display: grid;
    justify-items: end;
    align-content: start;
    gap: 6px;
  }

  /* However many there are, they leave most of the height to the table, and scroll instead. */
  .notices:has(:global(.notice)) {
    min-height: var(--controls-height);
    max-height: 40vh;
    overflow-y: auto;
    scrollbar-width: thin;
    padding: 12px var(--controls-width) 0 12px;
  }

  /* These come and go quickly, so they lie over the table instead of moving it each time. */
  .talk-notices {
    position: absolute;
    top: calc(100% + 12px);
    right: var(--controls-width);
    max-width: 50vw;
  }

  .content {
    position: relative;
  }

  /*
   * What the controls cover of the table, unless notices or a drawer keep it clear of them. The
   * tabs and the margin of the table keep the rest clear.
   */
  .page:not(
    :has(.notices :global(.notice)),
    :has(:global(.right .drawer:not([hidden])))
  ) :global(main) {
    --covered-width: calc(var(--controls-width) - 42px);
    --covered-height: calc(var(--controls-height) - 8px);
  }

  /*
   * Leaves room for the controls, unless notices keep the drawer below them. As a border, because
   * what is scrolled is cut off at that.
   */
  .page:not(:has(.notices :global(.notice))) :global(.right .drawer) {
    padding-top: 0;
    border-top: var(--controls-height) solid var(--panel);
  }
</style>
