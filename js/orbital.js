// Hydrogen-like orbitals with no radial node (1s, 2p, 3d, 4f): psi = P(x,y,z) * exp(-r/n),
// where P is the real harmonic polynomial of the orbital. Isosurface by marching tetrahedra,
// at the |psi| level that encloses ~90% of the probability (computed on the grid).

export const SETS = {
  s: [{ id: 's', P: () => 1 }],
  p: [
    { id: 'pz', P: (x, y, z) => z },
    { id: 'px', P: (x) => x },
    { id: 'py', P: (x, y) => y },
  ],
  d: [
    { id: 'dz2', P: (x, y, z) => 2 * z * z - x * x - y * y },
    { id: 'dxz', P: (x, y, z) => x * z },
    { id: 'dyz', P: (x, y, z) => y * z },
    { id: 'dxy', P: (x, y) => x * y },
    { id: 'dx2-y2', P: (x, y) => x * x - y * y },
  ],
  f: [
    { id: 'fz3', P: (x, y, z) => z * (2 * z * z - 3 * x * x - 3 * y * y) },
    { id: 'fxz2', P: (x, y, z) => x * (4 * z * z - x * x - y * y) },
    { id: 'fyz2', P: (x, y, z) => y * (4 * z * z - x * x - y * y) },
    { id: 'fxyz', P: (x, y, z) => x * y * z },
    { id: 'fz(x2-y2)', P: (x, y, z) => z * (x * x - y * y) },
    { id: 'fx(x2-3y2)', P: (x, y) => x * (x * x - 3 * y * y) },
    { id: 'fy(3x2-y2)', P: (x, y) => y * (3 * x * x - y * y) },
  ],
};
export const N_OF = { s: 1, p: 2, d: 3, f: 4 };
const LQ = { s: 0, p: 1, d: 2, f: 3 };

// Tetrahedra of a cube (corner bits x=1, y=2, z=4), sharing the 0-7 diagonal.
const TETS = [[0, 1, 3, 7], [0, 3, 2, 7], [0, 2, 6, 7], [0, 6, 4, 7], [0, 4, 5, 7], [0, 5, 1, 7]];

export function* buildOrbitalSteps(l, P, res = 44, enclosed = 0.9) {
  const n = N_OF[l];
  const k = 2 * LQ[l] + 3, theta = n / 2; // radial density r^(2l+2) e^(-2r/n): gamma(k, theta)
  const half = theta * (k + 4.5 * Math.sqrt(k));
  const N = res + 1, step = (2 * half) / res;
  const f = (x, y, z) => P(x, y, z) * Math.exp(-Math.hypot(x, y, z) / n);
  const v = new Float32Array(N * N * N);
  const dens = new Float32Array(N * N * N);
  for (let i = 0, q = 0; i < N; i++) { for (let j = 0; j < N; j++) for (let m = 0; m < N; m++, q++) {
    const val = f(-half + i * step, -half + j * step, -half + m * step);
    v[q] = val; dens[q] = val * val;
  } yield; }
  // Iso level enclosing `enclosed` of the total probability.
  const sorted = dens.slice().sort();
  let total = 0; for (let q = 0; q < sorted.length; q++) total += sorted[q];
  let acc = 0, iso2 = 0;
  for (let q = sorted.length - 1; q >= 0; q--) { acc += sorted[q]; if (acc >= enclosed * total) { iso2 = sorted[q]; break; } }
  const iso = Math.sqrt(iso2);
  const pos = [], nor = [], ph = [];
  const idx = (i, j, m) => (i * N + j) * N + m;
  const grad = (x, y, z) => {
    const h = step * 0.25;
    return [f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)];
  };
  const cx = new Float32Array(8), cy = new Float32Array(8), cz = new Float32Array(8), cv = new Float32Array(8);
  for (const sign of [1, -1]) {
    let any = false; for (let q = 0; q < v.length; q++) if (sign * v[q] > iso) { any = true; break; }
    if (!any) continue;
    const emit = (a, b) => {
      const t = (iso - cv[a]) / (cv[b] - cv[a]);
      const x = cx[a] + t * (cx[b] - cx[a]), y = cy[a] + t * (cy[b] - cy[a]), z = cz[a] + t * (cz[b] - cz[a]);
      const g = grad(x, y, z); const gl = Math.hypot(g[0], g[1], g[2]) || 1;
      pos.push(x, y, z); nor.push(-sign * g[0] / gl, -sign * g[1] / gl, -sign * g[2] / gl); ph.push(sign);
    };
    for (let i = 0; i < res; i++) { yield; for (let j = 0; j < res; j++) for (let m = 0; m < res; m++) {
      let inside = 0;
      for (let c = 0; c < 8; c++) {
        const di = c & 1, dj = (c >> 1) & 1, dm = (c >> 2) & 1;
        cv[c] = sign * v[idx(i + di, j + dj, m + dm)];
        if (cv[c] > iso) inside++;
      }
      if (inside === 0 || inside === 8) continue;
      for (let c = 0; c < 8; c++) {
        cx[c] = -half + (i + (c & 1)) * step; cy[c] = -half + (j + ((c >> 1) & 1)) * step; cz[c] = -half + (m + ((c >> 2) & 1)) * step;
      }
      for (const t of TETS) {
        const ins = t.filter((c) => cv[c] > iso), outs = t.filter((c) => cv[c] <= iso);
        if (ins.length === 1) { emit(ins[0], outs[0]); emit(ins[0], outs[1]); emit(ins[0], outs[2]); }
        else if (ins.length === 3) { emit(outs[0], ins[0]); emit(outs[0], ins[1]); emit(outs[0], ins[2]); }
        else if (ins.length === 2) {
          const [a, b] = ins, [c, d] = outs;
          emit(a, c); emit(a, d); emit(b, d);
          emit(a, c); emit(b, d); emit(b, c);
        }
      }
    } }
  }
  // Normalise to the unit sphere; swap so chemistry z (up) is screen y.
  let rmax = 0;
  for (let q = 0; q < pos.length; q += 3) rmax = Math.max(rmax, Math.hypot(pos[q], pos[q + 1], pos[q + 2]));
  const P3 = new Float32Array(pos.length), N3 = new Float32Array(nor.length);
  for (let q = 0; q < pos.length; q += 3) {
    P3[q] = pos[q] / rmax; P3[q + 1] = pos[q + 2] / rmax; P3[q + 2] = -pos[q + 1] / rmax;
    N3[q] = nor[q]; N3[q + 1] = nor[q + 2]; N3[q + 2] = -nor[q + 1];
  }
  return { positions: P3, normals: N3, phase: new Float32Array(ph), count: ph.length, iso, half };
}
// Same result in one go (tests, fallback).
export function buildOrbital(l, P, res = 44, enclosed = 0.9) {
  const g = buildOrbitalSteps(l, P, res, enclosed);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
// Same result, but gives the main thread back between slices of about `budget` ms, so no single task is long.
const yieldToMain = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
export async function buildOrbitalChunked(l, P, res = 44, enclosed = 0.9, budget = 8) {
  const g = buildOrbitalSteps(l, P, res, enclosed);
  let start = performance.now();
  let r = g.next();
  while (!r.done) {
    if (performance.now() - start > budget) { await yieldToMain(); start = performance.now(); }
    r = g.next();
  }
  return r.value;
}

// Compact cache form: positions as int16 (1/16000), normals as int8, phase as int8.
const POS_SCALE = 16000;
export function packMesh(m) {
  const positions = new Int16Array(m.positions.length), normals = new Int8Array(m.normals.length);
  for (let i = 0; i < positions.length; i++) { positions[i] = Math.round(m.positions[i] * POS_SCALE); normals[i] = Math.round(m.normals[i] * 127); }
  return { positions, normals, phase: Int8Array.from(m.phase), count: m.count };
}
export function unpackMesh(p) {
  const positions = new Float32Array(p.positions.length), normals = new Float32Array(p.normals.length);
  for (let i = 0; i < positions.length; i++) { positions[i] = p.positions[i] / POS_SCALE; normals[i] = p.normals[i] / 127; }
  return { positions, normals, phase: Float32Array.from(p.phase), count: p.count };
}
