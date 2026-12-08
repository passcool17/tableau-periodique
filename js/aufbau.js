// Filling order (aufbau / Madelung n + l rule) and table positions. Pure functions, no DOM.
import { NIST } from './data/nist.js';

export const CAP = { s: 2, p: 6, d: 10, f: 14 };
export const ORBITALS = { s: 1, p: 3, d: 5, f: 7 };
const L = { s: 0, p: 1, d: 2, f: 3 };

// Madelung order: sort by n + l, then by n. Built, not typed, so it can be checked.
export const ORDER = (() => {
  const subs = [];
  for (let n = 1; n <= 7; n++) for (const l of 'spdf') if (L[l] < n) subs.push({ n, l });
  return subs
    .filter((s) => s.n + L[s.l] <= 8 && !(s.l === 'd' && s.n > 6) && !(s.l === 'f' && s.n > 5) && !(s.n === 7 && s.l !== 's' && s.l !== 'p'))
    .sort((a, b) => (a.n + L[a.l]) - (b.n + L[b.l]) || a.n - b.n)
    .map((s) => ({ ...s, key: `${s.n}${s.l}` }));
})();

export const ELEMENT_COUNT = 118;

// Idealised configuration from the filling rule: [{n,l,key,e}] in filling order.
export function idealConfig(z) {
  const out = [];
  let left = z;
  for (const s of ORDER) {
    if (!left) break;
    const e = Math.min(left, CAP[s.l]);
    out.push({ ...s, e });
    left -= e;
  }
  return out;
}

// Real ground state measured (NIST ASD), Z <= 103. null if not available.
export function realConfig(z) {
  const r = NIST[z];
  return r ? r.map(([n, l, e]) => ({ n, l, key: `${n}${l}`, e })) : null;
}

export function sameConfig(a, b) {
  const m = (c) => c.filter((x) => x.e).map((x) => `${x.key}${x.e}`).sort().join(' ');
  return m(a) === m(b);
}

// Where the last electron goes, by the rule.
export function lastSub(z) { const c = idealConfig(z); return c[c.length - 1]; }
export function blockOf(z) { return lastSub(z).l; }

export function periodOf(z) {
  const s = lastSub(z);
  return s.n + { s: 0, p: 0, d: 1, f: 2 }[s.l];
}

// Position in the 18-column table (f rows drawn apart as rows 9 and 10) or the 32-column long form.
export function position(z, wide = false) {
  const s = lastSub(z);
  const k = s.e; // index inside its subshell, 1-based
  const period = periodOf(z);
  if (z === 2) return { col: wide ? 32 : 18, row: 1 };
  if (wide) {
    const base = { s: 0, f: 2, d: 16, p: 26 }[s.l];
    return { col: base + k, row: period };
  }
  if (s.l === 's') return { col: k, row: period };
  if (s.l === 'p') return { col: 12 + k, row: period };
  if (s.l === 'd') return { col: 2 + k, row: period };
  return { col: 2 + k, row: period + 3 }; // f: rows 9 (period 6) and 10 (period 7), under columns 3..16
}

export const PERIOD_LENGTHS = [1, 2, 3, 4, 5, 6, 7].map((p) => {
  let c = 0; for (let z = 1; z <= ELEMENT_COUNT; z++) if (periodOf(z) === p) c++; return c;
});

// Orbital boxes with Hund's rule: spread one per box first, then pair.
export function boxes(l, e) {
  const m = ORBITALS[l];
  return Array.from({ length: m }, (_, i) => (e > i ? 1 : 0) + (e > m + i ? 1 : 0));
}

const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sup = (n) => String(n).split('').map((d) => SUP[d]).join('');
export function configText(cfg) {
  return cfg.filter((x) => x.e).map((x) => `${x.key}${sup(x.e)}`).join(' ');
}
