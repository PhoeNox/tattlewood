// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Language } from "../language";

type TextWithValues = (...values: never[]) => string;

export type Texts = Record<string, Record<Language, string | TextWithValues>>;
