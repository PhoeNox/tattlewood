// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import "@testing-library/jest-dom/vitest";
// The plugin svelteTesting would load this by absolute path, which fails
// when node_modules lies outside the root, as in a nested worktree.
import "@testing-library/svelte/vitest";
