// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TableNotice } from "../../session/tableNotice";
import type { Texts } from "../texts";

export const tableNoticeTexts = {
  timeIsUp: { de: "Die Zeit ist um", en: "Time is up" },
} satisfies Texts & Record<TableNotice["kind"], unknown>;
