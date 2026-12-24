<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PersonId } from "../../table/person";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { pageTalks } from "./pageTalks.svelte";
  import { talkTexts as texts } from "./talkTexts";

  /** The own Talk Request to this person while it is open. */
  const { person }: { person: PersonId } = $props();
  const page = pageTalks();
</script>

<p role="status">{texts.asked[currentLanguage.value]}</p>
<button type="button" onclick={() => page.talk({ type: "withdraw", to: person })}>
  {texts.withdraw[currentLanguage.value]}
</button>

<style>
  button {
    justify-self: start;
  }
</style>
