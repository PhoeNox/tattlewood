<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy } from "svelte";
  import { browserStorage } from "../browserStorage";
  import { createRoomIdentity, readInvitation, type RoomIdentity } from "../connection/invitation";
  import { hostRoom, joinRoom } from "../connection/nostrRoom";
  import type { HostedRoom } from "../connection/room";
  import { browserMedia } from "../media/browserMedia";
  import { gameStorage } from "../session/gameStorage";
  import { playerStorage } from "../session/playerStorage";
  import { claimRoom } from "../session/roomClaim";
  import { focusingClickedButtons } from "./clickFocus";
  import { droppingKeyRepeats } from "./clickGuards";
  import { currentLanguage } from "./currentLanguage.svelte";
  import DamagedInvitation from "./join/DamagedInvitation.svelte";
  import JoinScreen from "./join/JoinScreen.svelte";
  import ModeratorScreen from "./moderator/ModeratorScreen.svelte";
  import RoomInOtherTab from "./moderator/RoomInOtherTab.svelte";
  import { turnRelaySetting } from "./moderator/turnRelaySetting";
  import StartScreen from "./start/StartScreen.svelte";
  import StorageNotice from "./StorageNotice.svelte";
  import TopBar from "./TopBar.svelte";

  const storage = gameStorage(browserStorage);
  let address = $state(location.href);
  const invitation = $derived(readInvitation(address));
  let hostedRoom = $state.raw<HostedRoom>();
  let claim = $state<"asking" | "inOtherTab">();
  let letGoOfRoom: (() => void) | undefined;

  currentLanguage.restore();
  followAddress();
  onDestroy(leaveRoom);

  /** The Moderator's own Room stays open, unless the address invites to another one. */
  function followAddress() {
    address = location.href;
    const identity = storage.room();
    const isOtherRoom = invitation?.accepted === true
      && invitation.content.roomSecret !== identity?.roomSecret;
    if (identity === undefined || isOtherRoom) {
      leaveRoom();
    } else {
      claimStoredRoom(storage.room);
    }
  }

  function openRoom() {
    claimStoredRoom(() => storage.room() ?? newRoom());
  }

  function newRoom(): RoomIdentity {
    const identity = createRoomIdentity();
    storage.keepRoom(identity);
    return identity;
  }

  /** A tab that finds the Room in another tab changes nothing until that tab lets go. */
  function claimStoredRoom(roomToHost: () => RoomIdentity | undefined) {
    if (letGoOfRoom !== undefined) return;
    claim = "asking";
    letGoOfRoom = claimRoom(
      navigator.locks,
      () => host(roomToHost()),
      () => (claim = "inOtherTab"),
    );
  }

  function host(identity: RoomIdentity | undefined) {
    if (identity === undefined) {
      leaveForGood();
    } else {
      claim = undefined;
      hostedRoom = hostRoom(identity, location.href, turnRelaySetting);
    }
  }

  /** An Invitation in the address can only be to the Room that was left, and goes with it. */
  function leaveForGood() {
    history.replaceState(null, "", location.pathname + location.search);
    address = location.href;
    leaveRoom();
  }

  function leaveRoom() {
    letGoOfRoom?.();
    letGoOfRoom = undefined;
    claim = undefined;
    hostedRoom = undefined;
  }

  $effect(() => {
    document.documentElement.lang = currentLanguage.value;
  });
</script>

<svelte:window
  onhashchange={followAddress}
  onkeydowncapture={droppingKeyRepeats}
  onclickcapture={focusingClickedButtons}
/>

{#if hostedRoom !== undefined}
  <ModeratorScreen room={hostedRoom} {storage} media={browserMedia} onleave={leaveForGood} />
{:else if claim === "inOtherTab"}
  <TopBar />
  <RoomInOtherTab />
{:else if claim === "asking"}
  <!-- The answer comes within moments. -->
  <TopBar />
{:else if invitation === undefined}
  <TopBar />
  <StartScreen onopenroom={openRoom} />
{:else if invitation.accepted}
  {@const content = invitation.content}
  {@const seatStorage = playerStorage(browserStorage, content.roomSecret)}
  {#key address}
    <JoinScreen openRoom={() => joinRoom(content)} storage={seatStorage} media={browserMedia} />
  {/key}
{:else}
  <TopBar />
  <DamagedInvitation />
{/if}
<StorageNotice />
