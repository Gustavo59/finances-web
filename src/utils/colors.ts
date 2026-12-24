import type { LimitUsage } from "../api/types";

// Ant Design's own preset palette (the "6" shade of each hue) — chosen
// because these are already tuned to be visually distinct from one
// another, so picking randomly from here reads better than a fully random
// hex would.
const ACCOUNT_COLOR_PALETTE = [
  "#f5222d", // red
  "#fa541c", // volcano
  "#fa8c16", // orange
  "#faad14", // gold
  "#fadb14", // yellow
  "#a0d911", // lime
  "#52c41a", // green
  "#13c2c2", // cyan
  "#1677ff", // blue
  "#2f54eb", // geekblue
  "#722ed1", // purple
  "#eb2f96", // magenta
];

/** Picks a color not already used by an existing account, so two accounts
 * never default to the same color. Falls back to a fully random hex (still
 * avoiding an exact repeat where possible) once every palette color is
 * already taken.
 */
export function pickRandomAccountColor(usedColors: string[]): string {
  const used = new Set(usedColors.map((c) => c.toLowerCase()));
  const available = ACCOUNT_COLOR_PALETTE.filter((c) => !used.has(c.toLowerCase()));

  if (available.length > 0) {
    return available[Math.floor(Math.random() * available.length)];
  }

  let color: string;
  let attempts = 0;
  do {
    color = `#${Math.floor(Math.random() * 0xffffff)
      .toString(16)
      .padStart(6, "0")}`;
    attempts += 1;
  } while (used.has(color) && attempts < 10);
  return color;
}

/** A spending limit's bar: amber near the ceiling (80%), red past it. */
export function limitColor(status: LimitUsage["status"] | undefined): string {
  if (status === "over") return "#dc2626";
  return status === "near" ? "#d97706" : "#64748b";
}
