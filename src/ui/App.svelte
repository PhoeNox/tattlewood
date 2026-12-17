<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { browserStorage } from "../browserStorage";
  import { createRoomIdentity, readInvitation } from "../connection/invitation";
  import { hostRoom, joinRoom } from "../connection/nostrRoom";
  import type { HostedRoom } from "../connection/room";
  import { gameStorage } from "../session/gameStorage";
  import { playerStorage } from "../session/playerStorage";
  import { currentLanguage } from "./currentLanguage.svelte";
  import DamagedInvitation from "./join/DamagedInvitation.svelte";
  import JoinScreen from "./join/JoinScreen.svelte";
  import LanguageSwitch from "./LanguageSwitch.svelte";
  import ModeratorScreen from "./moderator/ModeratorScreen.svelte";
  import { rememberedTurnRelay } from "./moderator/turnRelaySetting";
  import StartScreen from "./start/StartScreen.svelte";
  import StorageNotice from "./StorageNotice.svelte";

  const storage = gameStorage(browserStorage);
  let address = $state(location.href);
  const invitation = $derived(readInvitation(address));
  let hostedRoom = $state.raw<HostedRoom>();

  currentLanguage.restore();
  followAddress();

  /** The Moderator's own Room stays open, unless the address invites to another one. */
  function followAddress() {
    address = location.href;
    const identity = storage.room();
    const isOtherRoom = invitation?.accepted === true
      && invitation.content.roomSecret !== identity?.roomSecret;
    if (identity === undefined || isOtherRoom) {
      hostedRoom = undefined;
    } else {
      hostedRoom ??= hostRoom(identity, location.href, rememberedTurnRelay);
    }
  }

  function openRoom() {
    const identity = createRoomIdentity();
    storage.keepRoom(identity);
    hostedRoom = hostRoom(identity, location.href, rememberedTurnRelay);
  }

  $effect(() => {
    document.documentElement.lang = currentLanguage.value;
  });
</script>

<svelte:window onhashchange={followAddress} />

<header>
  <LanguageSwitch />
</header>
{#if hostedRoom !== undefined}
  <ModeratorScreen room={hostedRoom} {storage} />
{:else if invitation === undefined}
  <StartScreen onopenroom={openRoom} />
{:else if invitation.accepted}
  {@const content = invitation.content}
  {@const seatStorage = playerStorage(browserStorage, content.roomSecret)}
  {#key address}
    <JoinScreen openRoom={() => joinRoom(content)} storage={seatStorage} />
  {/key}
{:else}
  <DamagedInvitation />
{/if}
<StorageNotice />

<style>
  header {
    position: absolute;
    top: 16px;
    right: 16px;
  }
</style>
