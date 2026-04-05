/** Indian Rupee formatting (en-IN grouping). */

/**
 * @param {number} n
 * @param {{ minimumFractionDigits?: number; maximumFractionDigits?: number; compactAxis?: boolean }} [opts]
 */
export function formatINR(n, opts = {}) {
  const min = opts.minimumFractionDigits ?? 2;
  const max = opts.maximumFractionDigits ?? 2;
  if (opts.compactAxis && Math.abs(n) >= 100000) {
    const lakhs = n / 100000;
    const s =
      Math.abs(lakhs) >= 10
        ? lakhs.toFixed(1)
        : lakhs.toFixed(2);
    return `₹${s}L`;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  }).format(n);
}

/** Plain number with Indian grouping (no symbol) — for tooltips that add prefix text */
export function formatINRNumber(n, maxFrac = 2) {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFrac,
  }).format(n);
}
