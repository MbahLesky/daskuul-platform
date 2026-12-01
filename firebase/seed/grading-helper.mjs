/**
 * Exact BigInt rational grading math mirroring admin/src/engine (AGENT_CONTEXT.md §7).
 * Ensures seeded Sequence 1 draft report cards match the admin engine to the last decimal.
 */

function absBigInt(x) {
  return x < 0n ? -x : x;
}

function gcd(a, b) {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function rat(num, den = 1n) {
  if (den === 0n) throw new Error('Zero denominator');
  const sign = den < 0n ? -1n : 1n;
  const n = num * sign;
  const d = den * sign;
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

export function ratFromDecimal(value) {
  const str = String(value).trim();
  const neg = str.startsWith('-');
  const clean = neg ? str.slice(1) : str;
  const [intPart, fracPart = ''] = clean.split('.');
  const scale = 10n ** BigInt(fracPart.length);
  const num = BigInt(intPart + fracPart) * (neg ? -1n : 1n);
  return rat(num, scale);
}

export function ratAdd(a, b) {
  return rat(a.n * b.d + b.n * a.d, a.d * b.d);
}

export function ratMul(a, b) {
  return rat(a.n * b.n, a.d * b.d);
}

export function ratDiv(a, b) {
  return rat(a.n * b.d, a.d * b.n);
}

/** Half-up rounding to fixed decimals, returning JS number (e.g. 12.345 -> 12.35). */
export function roundHalfUp(r, decimals = 2) {
  const scale = 10n ** BigInt(decimals);
  const neg = r.n < 0n;
  const absN = absBigInt(r.n) * scale;
  const q = absN / r.d;
  const rem = absN % r.d;
  const rounded = rem * 2n >= r.d ? q + 1n : q;
  const signed = neg ? -rounded : rounded;
  return Number(signed) / Number(scale);
}

export function meanRationals(list) {
  const valid = list.filter((x) => x !== null && x !== undefined);
  if (valid.length === 0) return null;
  const total = valid.reduce((acc, v) => ratAdd(acc, v), rat(0n, 1n));
  return ratDiv(total, rat(BigInt(valid.length), 1n));
}

export function studentAverageRational(subjectRows) {
  let weightedSum = rat(0n, 1n);
  let coefSum = rat(0n, 1n);
  for (const row of subjectRows) {
    if (!row.markRational) continue;
    const c = ratFromDecimal(row.coefficient);
    weightedSum = ratAdd(weightedSum, ratMul(row.markRational, c));
    coefSum = ratAdd(coefSum, c);
  }
  if (coefSum.n === 0n) return null;
  return ratDiv(weightedSum, coefSum);
}

export function competitionRanks(avgRationals) {
  const keyed = avgRationals.map((r, idx) => ({
    idx,
    roundedCents: r ? Math.round(roundHalfUp(r, 2) * 100) : null,
  }));
  const ranked = keyed
    .filter((k) => k.roundedCents !== null)
    .sort((a, b) => b.roundedCents - a.roundedCents);

  const out = new Array(avgRationals.length).fill(null);
  let lastVal = null;
  let lastRank = 0;
  for (let i = 0; i < ranked.length; i += 1) {
    const item = ranked[i];
    if (lastVal !== null && item.roundedCents === lastVal) {
      out[item.idx] = lastRank;
    } else {
      lastRank = i + 1;
      lastVal = item.roundedCents;
      out[item.idx] = lastRank;
    }
  }
  return out;
}

export function remarkForAverage(avgRational) {
  if (!avgRational) return null;
  const rounded = roundHalfUp(avgRational, 2);
  if (rounded < 10) return 'Fail';
  if (rounded < 12) return 'Fair';
  if (rounded < 14) return 'Good';
  if (rounded < 16) return 'Very Good';
  return 'Excellent';
}
