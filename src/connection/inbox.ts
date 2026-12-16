// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export interface Inbox {
  readonly deliver: (text: string) => void;
  readonly listen: (listener: (text: string) => void) => void;
}

/** Keeps messages that arrive before somebody listens. */
export function inbox(): Inbox {
  const early: string[] = [];
  let receive = (text: string) => {
    early.push(text);
  };
  return {
    deliver: (text) => receive(text),
    listen: (listener) => {
      receive = listener;
      early.splice(0).forEach((text) => listener(text));
    },
  };
}
