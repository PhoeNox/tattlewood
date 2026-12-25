// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** In pixels; less than this nobody sees. */
const tolerance = 0.5;

/** The browser scrolls by whole physical pixels, so at the end up to one of them can be missing. */
const scrollStep = 1 / devicePixelRatio;

/** Everything that is wrong with the overlay of a Private Talk as it is laid out now, in words. */
export function overlayFaults(overlay: HTMLElement, isSmall: boolean): string[] {
  const reachFaults = partFaults(overlay, isSmall);
  if (isSmall) return [...reachFaults, ...earlyWraps(overlay)];
  const faults = gridFaults(overlay);
  return [...reachFaults, ...(faults.length > 0 ? faults : gridFaultsWhenRoundedUp(overlay))];
}

function partFaults(overlay: HTMLElement, isSmall: boolean): string[] {
  const area = overlay.closest("main")!.getBoundingClientRect();
  const frame = overlay.getBoundingClientRect();
  // The title of the small overlay is there for assistive technology only.
  const shown = isSmall ? "h3, figure, button" : "h2, h3, figure, button";
  const parts = [...overlay.querySelectorAll(shown)]
    .filter((part) => part.parentElement!.closest("figure") === null);
  const collapsed = parts.filter((part) => !hasSize(part)).map(nameOf);
  const unreachable = parts
    .filter((part) => hasSize(part) && !canBeReached(part, overlay))
    .map(nameOf);
  overlay.scrollTop = 0;

  const faults: string[] = [];
  if (!isWithin(frame, area)) faults.push("the overlay is larger than the table area");
  if (collapsed.length > 0) faults.push(`has no size: ${collapsed.join(", ")}`);
  if (unreachable.length > 0) {
    faults.push(`cannot be scrolled into full view: ${unreachable.join(", ")}`);
  }
  return faults;
}

/** A picture needs one without its name as well, which is that of the button over it. */
function hasSize(part: Element): boolean {
  return [part, ...part.querySelectorAll("button")].every((element) => {
    const { width, height } = element.getBoundingClientRect();
    return width > 1 && height > 1;
  });
}

function canBeReached(part: Element, overlay: HTMLElement): boolean {
  part.scrollIntoView({ block: "nearest" });
  undoScrollingByScriptOnly(part);
  const box = part.getBoundingClientRect();
  const frame = overlay.getBoundingClientRect();
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return isWithin(box, frame, scrollStep) && part.contains(hit);
}

/** scrollIntoView scrolls boxes with hidden overflow as well, which nobody can do by hand. */
function undoScrollingByScriptOnly(part: Element): void {
  for (let box = part.parentElement; box !== null; box = box.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(box);
    if (overflowX === "hidden") box.scrollLeft = 0;
    if (overflowY === "hidden") box.scrollTop = 0;
  }
}

function isWithin(box: DOMRect, area: DOMRect, slack = tolerance): boolean {
  return box.top >= area.top - slack
    && box.bottom <= area.bottom + slack
    && box.left >= area.left - slack
    && box.right <= area.right + slack;
}

function nameOf(part: Element): string {
  const text = part.textContent.trim();
  if (part.matches("figure")) return `picture of ${text}`;
  return part.matches(".buttons") ? "the buttons" : `"${text}"`;
}

/** The large overlay plans its rows for the largest pictures that fit into their area. */
function gridFaults(overlay: HTMLElement): string[] {
  const people = overlay.querySelector(".people")!;
  const area = people.getBoundingClientRect();
  const pictures = [...people.querySelectorAll("figure")];
  const boxes = pictures.map((picture) => picture.getBoundingClientRect());
  const gap = parseFloat(getComputedStyle(people).columnGap);
  const nameHeight = people.querySelector("figcaption")!.getBoundingClientRect().height;
  const planned = plannedRows(pictures.length, area, gap, nameHeight);
  const tops = boxes.map(({ top }) => Math.round(top));
  const rows = new Set(tops).size;
  const outside = pictures.filter((_, index) => !isWithin(boxes[index], area)).map(nameOf);

  const faults: string[] = [];
  if (!planned.includes(rows)) {
    faults.push(`pictures stand in ${rows} rows instead of ${planned.join(" or ")}`);
  }
  if (outside.length > 0) faults.push(`outside the area for pictures: ${outside.join(", ")}`);
  return faults;
}

/** More than one number of rows when they come to pictures of the same size, but for a pixel. */
function plannedRows(count: number, area: DOMRect, gap: number, nameHeight: number): number[] {
  const choices = Array.from({ length: count }, (_, index) => {
    const columns = index + 1;
    const rows = Math.ceil(count / columns);
    const byWidth = (area.width - (columns - 1) * gap) / columns;
    const byHeight = ((area.height - (rows - 1) * gap) / rows - nameHeight) * 4 / 3;
    return { rows, width: Math.min(byWidth, byHeight) };
  });
  const widths = choices.map(({ width }) => width);
  const largest = Math.max(...widths);
  const best = choices.filter(({ width }) => width > largest - 1).map(({ rows }) => rows);
  return [...new Set(best)];
}

/**
 * Chromium cuts widths down to 1/64 px. Other browsers round them up, by no more than what the
 * pictures are widened by here.
 */
function gridFaultsWhenRoundedUp(overlay: HTMLElement): string[] {
  const pictures = [...overlay.querySelectorAll<HTMLElement>(".people figure")];
  const width = parseFloat(getComputedStyle(pictures[0]).width);
  pictures.forEach((picture) => (picture.style.width = `${width + 2 / 64}px`));
  const faults = gridFaults(overlay).map((fault) => `if widths are rounded up, ${fault}`);
  pictures.forEach((picture) => (picture.style.width = ""));
  return faults;
}

/** In the small overlay everything flows, so a new row begins only once the one before is full. */
function earlyWraps(overlay: HTMLElement): string[] {
  const gap = parseFloat(getComputedStyle(overlay).columnGap);
  const parts = [...overlay.querySelectorAll("figure, .buttons")];
  let rowWidth = 0;
  const early = parts.filter((part, index) => {
    const width = neededWidth(part);
    const extendedWidth = rowWidth + gap + width;
    const beginsRow = index === 0 || leftOf(part) < rightOf(parts[index - 1]);
    rowWidth = beginsRow ? width : extendedWidth;
    return index > 0 && beginsRow && extendedWidth <= overlay.clientWidth - tolerance;
  });
  if (early.length === 0) return [];
  return [`in a new row although there is room before it: ${early.map(nameOf).join(", ")}`];
}

/** The buttons stand below each other. */
function neededWidth(part: Element): number {
  const contents = part.matches("figure") ? [part] : [...part.querySelectorAll("button")];
  const widths = contents.map((content) => content.getBoundingClientRect().width);
  return Math.max(...widths);
}

function leftOf(part: Element): number {
  return part.getBoundingClientRect().left;
}

function rightOf(part: Element): number {
  return part.getBoundingClientRect().right;
}
