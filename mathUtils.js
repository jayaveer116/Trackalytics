/**
 * Small financial / stats helpers (reusable “math layer” for the dashboard).
 * Keeps UI code thin and makes formulas easy to test or reuse from other projects.
 */

/** @param {number} n */
export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

/** @param {number} value @param {number} prior */
export function percentChange(value, prior) {
  if (prior === 0) return value === 0 ? 0 : null;
  return ((value - prior) / Math.abs(prior)) * 100;
}

/** Round for display */
export function roundMoney(n, decimals = 2) {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

/** Group amounts by key */
export function groupSum(items, keyFn, amountFn) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const it of items) {
    const k = keyFn(it);
    out[k] = (out[k] ?? 0) + amountFn(it);
  }
  return out;
}

/** @param {Record<string, number>} map */
export function maxEntry(map) {
  let bestK = null;
  let bestV = -Infinity;
  for (const [k, v] of Object.entries(map)) {
    if (v > bestV) {
      bestV = v;
      bestK = k;
    }
  }
  return bestK === null ? null : { key: bestK, value: bestV };
}

/** ISO date yyyy-mm-dd to month key yyyy-mm */
export function monthKey(isoDate) {
  return isoDate.slice(0, 7);
}
