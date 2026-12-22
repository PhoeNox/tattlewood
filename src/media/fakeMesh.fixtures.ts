// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { vi } from "vitest";
import { writable } from "../session/readable";
import type { OtherMedia, OwnMedia } from "./mesh";

/** Takes part with everything off, as far as the test does not say otherwise. */
export function fakeMesh(own: Partial<OwnMedia> = {}, others: readonly OtherMedia[] = []) {
  const initial: OwnMedia = {
    takesPart: true, replaced: false, microphone: "off", camera: "off", speaking: false,
    unseen: false, ...own,
  };
  const ownStore = writable(initial);
  return {
    own: ownStore,
    changeOwn: (change: Partial<OwnMedia>) => ownStore.set({ ...get(ownStore), ...change }),
    others: writable(others),
    camerasHidden: writable(false),
    turnMicrophone: vi.fn(),
    turnCamera: vi.fn(),
  };
}
