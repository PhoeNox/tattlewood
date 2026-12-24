// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export function report(results) {
  const findings = results.flatMap((result) => result.findings);
  const lines = results.flatMap(({ findings, ...talk }) => {
    const [first, ...others] = findings.filter(isFaulty);
    if (first === undefined) return [];
    const place = placeOf(talk, first.tableArea, others.length);
    return [`${place}: ${first.faults.join("; ")}`];
  });
  return { layouts: findings.length, faulty: findings.filter(isFaulty).length, lines };
}

function isFaulty({ faults }) {
  return faults.length > 0;
}

function placeOf({ window, people, isSmall }, tableArea, otherCount) {
  const scale = window.scale === 1 ? "" : ` at ${window.scale * 100}%`;
  const parts = [
    `${window.width}x${window.height}${scale}`,
    people === 1 ? "1 person" : `${people} people`,
    `${isSmall ? "small" : "large"} overlay`,
  ];
  if (tableArea !== undefined) {
    const others = otherCount === 0 ? "" : ` (and ${otherCount} more)`;
    parts.push(`table area ${tableArea.width}x${tableArea.height}${others}`);
  }
  return parts.join(", ");
}
