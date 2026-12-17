<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PlayerState } from "../../session/playerSession";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { joinScreenTexts as texts } from "./joinScreenTexts";

  const { state: playerState }: { state: PlayerState } = $props();
</script>

<p role="status">{texts[playerState][currentLanguage.value]}</p>
