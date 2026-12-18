<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { playerNameAt, type Seat } from "../../table/game";
  import { currentLanguage } from "../currentLanguage.svelte";
  import type { Picking } from "./nominationEntry.svelte";
  import { pickingQuestionTexts as texts } from "./pickingQuestionTexts";

  const { picking, seats }: { picking: Picking; seats: readonly Seat[] } = $props();

  const nominatorName = $derived(picking.nominator && playerNameAt(seats, picking.nominator));
</script>

{nominatorName === undefined
  ? texts.whoNominates[currentLanguage.value]
  : texts.whomNominates[currentLanguage.value](nominatorName)}
