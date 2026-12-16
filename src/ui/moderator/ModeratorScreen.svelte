<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { HostedRoom } from "../../connection/room";
  import { openModeratorSession } from "../../session/moderatorSession";
  import { currentLanguage } from "../currentLanguage.svelte";
  import ArrivalList from "./ArrivalList.svelte";
  import InvitationPanel from "./InvitationPanel.svelte";
  import { moderatorScreenTexts as texts } from "./moderatorScreenTexts";

  const { room }: { room: HostedRoom } = $props();

  const session = untrack(() => openModeratorSession(room));

  onDestroy(session.close);
</script>

<div class="layout">
  <aside>
    <InvitationPanel invitation={session.invitation} />
    <ArrivalList arrivals={session.arrivals} />
  </aside>
  <main>
    <h1>{texts.noSeats[currentLanguage.value]}</h1>
  </main>
</div>

<style>
  .layout {
    display: grid;
    grid-template-columns: minmax(270px, 340px) 1fr;
    height: 100vh;
  }

  aside {
    display: grid;
    align-content: start;
    gap: 28px;
    padding: 20px;
    background: var(--panel);
    overflow-y: auto;
  }

  main {
    display: grid;
    place-content: center;
    padding: 64px 24px 24px;
    text-align: center;
  }
</style>
