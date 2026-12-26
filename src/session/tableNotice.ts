// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Clock } from "../shared/clock";
import { writable, type Readable } from "../shared/readable";
import type { Timer } from "../table/timer";
import { openTimeUp } from "./timeUp";

/** What the Moderator and everyone with a Seat are told, wherever they are on their page. */
export type TableNotice =
  | {
    readonly kind: "timeIsUp";
    /** That of the Timer; empty for none. */
    readonly message: string;
  }
  | { readonly kind: "recall" };

export interface NoticeControls {
  /** For a moment only; what comes while the page is away is not made up for. */
  readonly notice: Readable<TableNotice | undefined>;
}

const NOTICE_MS = 3_000;

/** For `catchUp` see `openTimeUp`. */
export function openTableNotice(clock: Clock, catchUp: () => boolean) {
  const notice = writable<TableNotice | undefined>(undefined);
  const tellTimeUp = ({ message }: Timer) => show({ kind: "timeIsUp", message });
  const timeUp = openTimeUp(clock, catchUp, tellTimeUp);
  let cancel = () => {};

  function show(next: TableNotice) {
    cancel();
    notice.set(next);
    cancel = clock.after(NOTICE_MS, () => notice.set(undefined));
  }

  /** Stops the Timer that the page shows, so its time is never up. A late one is not told. */
  function recall({ isLate = false } = {}) {
    timeUp.silence();
    if (!isLate) show({ kind: "recall" });
  }

  function close() {
    timeUp.close();
    cancel();
  }

  const controls: NoticeControls = { notice };
  return { controls, followTimer: timeUp.follow, recall, close };
}
