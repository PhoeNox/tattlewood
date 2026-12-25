<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Phase } from "../../table/phase";

  /** Without a Phase the clearing lies in the light of the night. */
  const { phase }: { phase: Phase | undefined } = $props();

  $effect(() => {
    if (phase === undefined) return;
    document.body.dataset.phase = phase.kind;
    return () => {
      delete document.body.dataset.phase;
    };
  });
</script>
