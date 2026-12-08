// Checks the orbital meshes: every orbital gives triangles, p/d/f have both phases, timing.
import { SETS, buildOrbital } from '../js/orbital.js';
let fail = 0;
for (const [l, set] of Object.entries(SETS)) for (const o of set) {
  const t0 = performance.now(); const m = buildOrbital(l, o.P); const ms = performance.now() - t0;
  let pos = 0, neg = 0; for (const p of m.phase) p > 0 ? pos++ : neg++;
  const ok = m.count > 300 && m.count % 3 === 0 && pos > 0 && (l === 's' ? neg === 0 : neg > 0);
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${o.id.padEnd(11)} verts=${m.count} +${pos} -${neg} ${ms.toFixed(0)}ms`);
}
process.exit(fail ? 1 : 0);
