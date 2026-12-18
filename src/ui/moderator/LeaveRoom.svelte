<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import ConfirmedButton from "./ConfirmedButton.svelte";
  import { leaveRoomTexts as texts } from "./leaveRoomTexts";

  const { onleave }: { onleave: () => void } = $props();
</script>

<ConfirmedButton
  label={texts.leave[currentLanguage.value]}
  question={texts.question[currentLanguage.value]}
  keep={texts.stay[currentLanguage.value]}
  confirm={texts.leaveForGood[currentLanguage.value]}
  onconfirm={onleave}
/>
