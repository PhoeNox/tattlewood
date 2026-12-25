<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ShownTeam } from "./shownTeam";

  /** As high as the text it stands in, and silent, because the name of the Team stands with it. */
  const { team }: { team: ShownTeam } = $props();
</script>

<svg viewBox="-11 -11 22 22" aria-hidden="true">
  <circle r="11" fill={team.colour} />
  <path d={team.mark} />
</svg>

<style>
  svg {
    width: 1em;
    height: 1em;
    vertical-align: -0.12em;
  }

  path {
    fill: var(--ink);
  }
</style>
