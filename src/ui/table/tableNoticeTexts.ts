// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Language } from "../../language";
import type { TableNotice } from "../../session/tableNotice";
import type { Texts } from "../texts";

const tableNoticeTexts = {
  timeIsUp: { de: "Die Zeit ist um", en: "Time is up" },
  recall: {
    de: "Die Spielleitung bittet alle zurück an den Tisch",
    en: "The Moderator asks everyone back to the table",
  },
} satisfies Texts & Record<TableNotice["kind"], unknown>;

/** With the message of the Timer, if it has one. */
export function noticeText(notice: TableNotice, language: Language) {
  const headline = tableNoticeTexts[notice.kind][language];
  const message = notice.kind === "timeIsUp" ? notice.message : "";
  return { headline, message };
}
