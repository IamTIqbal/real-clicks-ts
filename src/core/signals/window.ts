import type { NormalizedClick } from "../types.js";

const sortedCache = new WeakMap<readonly NormalizedClick[], NormalizedClick[]>();

/** The group sorted by click time, computed once per group array. */
export function sortedByTime(group: readonly NormalizedClick[]): NormalizedClick[] {
  let sorted = sortedCache.get(group);
  if (!sorted) {
    sorted = [...group].sort((a, b) => a.clickedAt - b.clickedAt || a.index - b.index);
    sortedCache.set(group, sorted);
  }
  return sorted;
}

/** Index of the first click at or after `time` in a time-sorted list. */
export function firstAtOrAfter(sorted: readonly NormalizedClick[], time: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid]!.clickedAt < time) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Clicks in a time-sorted list with clickedAt between `from` and `to`, both included. */
export function between(sorted: readonly NormalizedClick[], from: number, to: number): NormalizedClick[] {
  const out: NormalizedClick[] = [];
  for (let i = firstAtOrAfter(sorted, from); i < sorted.length && sorted[i]!.clickedAt <= to; i++) {
    out.push(sorted[i]!);
  }
  return out;
}
