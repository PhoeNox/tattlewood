// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { browserStorage } from "../../browserStorage";
import { isRecord, parseJson } from "../../json";
import type { Language } from "../../language";
import type { StartTimer } from "../../table/timer";
import { timerDialogTexts } from "./timerDialogTexts";

const storageKey = "tattlewood.timer";

export type TimerSetting = Pick<StartTimer, "minutes" | "message">;

export const shortestTimer = 1;
export const longestTimer = 60;
/** In UTF-16 units, as the length limit of an input field counts. */
export const longestTimerMessage = 80;

/** What was started last in this browser, or else the usual, with a message in that language. */
export function rememberedTimer(language: Language): TimerSetting {
  const remembered = parseJson(browserStorage.read(storageKey) ?? "");
  return isPossible(remembered)
    ? remembered
    : { minutes: 5, message: timerDialogTexts.usualMessage[language] };
}

export function rememberTimer(setting: TimerSetting) {
  const text = JSON.stringify(setting);
  browserStorage.write(storageKey, text);
}

function isPossible(remembered: unknown): remembered is TimerSetting {
  if (!isRecord(remembered)) return false;
  const { minutes, message } = remembered;
  return Number.isInteger(minutes)
    && (minutes as number) >= shortestTimer
    && (minutes as number) <= longestTimer
    && typeof message === "string"
    && message.length <= longestTimerMessage;
}
