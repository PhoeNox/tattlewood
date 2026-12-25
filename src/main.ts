// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { mount } from "svelte";
import App from "./ui/App.svelte";
import "./ui/fonts/fonts.css";
import "./ui/base.css";
import "./ui/clearing.css";

mount(App, { target: document.body });
