<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { MediaMesh } from "../../media/mesh";
  import type { PersonId } from "../../table/person";
  import { withoutConnection } from "../../talk/directConnection";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { talkTexts as texts } from "./talkTexts";

  /** For whoever is about to send this person a Talk Request; empty while they are connected. */
  const { person, mesh }: { person: PersonId; mesh: MediaMesh } = $props();
  const { others } = $derived(mesh);
</script>

{#if withoutConnection($others).includes(person)}
  <p>{texts.noConnection[currentLanguage.value]}</p>
{/if}

<style>
  p {
    margin: 0;
    font-size: 15px;
    color: var(--soft);
  }
</style>
