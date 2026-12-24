<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { theModerator } from "../../table/person";
  import WriteButton from "../chat/WriteButton.svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { tableTexts } from "../table/tableTexts";
  import PersonTalk from "../talk/PersonTalk.svelte";

  const titleId = $props.id();
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{tableTexts.moderator[currentLanguage.value]}</h2>
  <PersonTalk person={theModerator} />
  <WriteButton partner={theModerator} />
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    padding-top: 16px;
    border-top: 1px solid var(--line);
    overflow-wrap: anywhere;
  }
</style>
