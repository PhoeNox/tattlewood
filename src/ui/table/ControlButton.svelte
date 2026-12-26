<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { ariaKey, keyName, type ShortcutId } from "./shortcuts.svelte";

  interface Props extends HTMLButtonAttributes {
    label: string;
    isOn: boolean;
    shortcut?: ShortcutId;
    element?: HTMLButtonElement;
    children: Snippet;
  }

  let {
    label, isOn, shortcut, element = $bindable(), children, ...passedOn
  }: Props = $props();

  const title = $derived(shortcut === undefined
    ? label
    : `${label} (${keyName(shortcut, currentLanguage.value)})`);
</script>

<button
  bind:this={element}
  type="button"
  class:on={isOn}
  aria-label={label}
  aria-keyshortcuts={shortcut && ariaKey(shortcut)}
  {title}
  {...passedOn}
>{@render children()}</button>

<style>
  button {
    display: grid;
    place-items: center;
    padding: 5px 10px;
    font-size: 22px;
    line-height: 1;
  }

  .on {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--panel);
  }
</style>
