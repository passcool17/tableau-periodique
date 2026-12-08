// Alternative views: a spiral (one turn per row) and a wave (one cycle per row). SVG, no library.
import { h } from './ui.js';
import { SYMBOLS } from './data/elements.js';
import { periodOf, blockOf, ELEMENT_COUNT, PERIOD_LENGTHS } from './aufbau.js';

const NS = { __svg: true };
function layout(kind) {
  const pts = [];
  const start = [0]; PERIOD_LENGTHS.forEach((L, i) => start.push(start[i] + L));
  for (let z = 1; z <= ELEMENT_COUNT; z++) {
    const p = periodOf(z), L = PERIOD_LENGTHS[p - 1], i = z - start[p - 1]; // i: 1..L
    const frac = i / L;
    if (kind === 'spiral') {
      const a = -Math.PI / 2 + frac * 2 * Math.PI;
      // Each turn starts and ends on the noble-gas line (top), so the period is one full loop.
      // Two spacings: the same angle step within a row, and a larger gap from the last element of a row
      // to the first of the next, so H/He (row 1) and the inner loops are not crowded.
      const STEP = 40, ROW_GAP = 30;
      const r = 30 + ((i - 1) / L) * STEP + (p - 1) * (STEP + ROW_GAP);
      pts.push({ z, x: Math.cos(a) * r, y: Math.sin(a) * r });
    } else {
      const x = start[p - 1] + i; // one unit per element
      pts.push({ z, x: x * 9, y: -Math.sin(frac * 2 * Math.PI) * (18 + p * 7) });
    }
  }
  return pts;
}

export function createAltView(kind, { label, onPick }) {
  const pts = layout(kind);
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const pad = 22;
  const minX = Math.min(...xs) - pad, minY = Math.min(...ys) - pad;
  const w = Math.max(...xs) + pad - minX, hgt = Math.max(...ys) + pad - minY;
  const svg = h('svg', { viewBox: `${minX} ${minY} ${w} ${hgt}`, class: `alt alt-${kind}`, role: 'group', 'aria-label': label });
  // Path through all elements, in order.
  let d = '';
  pts.forEach((p, i) => { d += `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`; });
  svg.append(h('path', { ...NS, d, class: 'alt-path' }));
  if (kind === 'spiral') svg.append(h('line', { ...NS, x1: 0, y1: 0, x2: 0, y2: minY + 6, class: 'alt-ray' }));
  else svg.append(h('line', { ...NS, x1: minX, y1: 0, x2: minX + w, y2: 0, class: 'alt-ray' }));
  const r = kind === 'spiral' ? 11 : 6.5;
  for (const p of pts) {
    const g = h('g', { ...NS, class: `alt-el b-${blockOf(p.z)}`, transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`, tabindex: '0', role: 'button', 'aria-label': `${p.z} ${SYMBOLS[p.z - 1]}` });
    g.append(h('circle', { ...NS, r }));
    if (kind === 'spiral') g.append(h('text', { ...NS, 'text-anchor': 'middle', dy: '0.35em', text: SYMBOLS[p.z - 1] }));
    const pick = () => onPick(p.z);
    g.addEventListener('click', pick);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    svg.append(g);
  }
  return {
    el: svg,
    select(z) { svg.querySelectorAll('.alt-el').forEach((g, i) => g.classList.toggle('cur', i + 1 === z)); },
  };
}
