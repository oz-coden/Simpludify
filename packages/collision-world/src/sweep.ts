import type { Entry } from "./collision-targets";

export function byX(a: Entry, b: Entry): number {
  return a.geometry.minX - b.geometry.minX || a.id - b.id;
}

function byY(a: Entry, b: Entry): number {
  return a.geometry.minY - b.geometry.minY || a.id - b.id;
}

/** Prefer the axis with lower projected occupancy. No per-cell storage or
 * second sort. Ties (including degenerate spans) retain the X sweep. */
export function sortForSweep(entries: Entry[], tolerance: number): boolean {
  if (entries.length < 2) return false;
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  let widths = 0,
    heights = 0;
  for (const { geometry: g } of entries) {
    left = Math.min(left, g.minX);
    right = Math.max(right, g.maxX);
    top = Math.min(top, g.minY);
    bottom = Math.max(bottom, g.maxY);
    widths += g.maxX - g.minX + tolerance;
    heights += g.maxY - g.minY + tolerance;
  }
  const vertical =
    heights / (bottom - top + tolerance) < widths / (right - left + tolerance);
  entries.sort(vertical ? byY : byX);
  return vertical;
}
