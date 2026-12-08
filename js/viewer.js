// Tiny WebGL1 viewer for one orbital mesh: 2 draw calls (mesh + axes), renders only when needed.
const VS = `attribute vec3 p; attribute vec3 n; attribute float ph;
uniform mat4 mvp; uniform mat3 rot; varying vec3 vn; varying float vph; varying vec3 vp;
void main(){ vn = rot * n; vph = ph; vp = rot * p; gl_Position = mvp * vec4(p, 1.0); }`;
const FS = `precision mediump float; varying vec3 vn; varying float vph; varying vec3 vp;
uniform vec3 cPos; uniform vec3 cNeg;
void main(){
  vec3 N = normalize(vn);
  vec3 L = normalize(vec3(0.45, 0.75, 0.6));
  vec3 V = vec3(0.0, 0.0, 1.0);
  float d = max(dot(N, L), 0.0);
  float s = pow(max(dot(N, normalize(L + V)), 0.0), 32.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
  vec3 base = vph > 0.0 ? cPos : cNeg;
  vec3 c = base * (0.28 + 0.78 * d) + vec3(0.35) * s + base * rim * 0.35;
  gl_FragColor = vec4(c, 1.0);
}`;
const LVS = `attribute vec3 p; uniform mat4 mvp; void main(){ gl_Position = mvp * vec4(p, 1.0); }`;
const LFS = `precision mediump float; uniform vec4 col; void main(){ gl_FragColor = col; }`;

function compile(gl, vs, fs) {
  const pr = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  return pr;
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

function matrices(yaw, pitch, aspect) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // rot = Rx(pitch) * Ry(yaw), column-major mat3
  const r = [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy];
  const f = 1 / Math.tan((38 * Math.PI) / 360), near = 0.1, far = 20, dist = 3.3;
  const fx = aspect >= 1 ? f / aspect : f, fy = aspect >= 1 ? f : f * aspect;
  const P = [fx, 0, 0, 0, 0, fy, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
  const M = [r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, -dist, 1];
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) {
    let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + rr] * M[c * 4 + k]; out[c * 4 + rr] = s;
  }
  return { mvp: out, rot: new Float32Array(r) };
}

export function createViewer(canvas, { colors, reduceMotion }) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const prog = compile(gl, VS, FS), lprog = compile(gl, LVS, LFS);
  const buf = { p: gl.createBuffer(), n: gl.createBuffer(), ph: gl.createBuffer(), axes: gl.createBuffer() };
  const ax = new Float32Array([-1.25, 0, 0, 1.25, 0, 0, 0, -1.25, 0, 0, 1.25, 0, 0, 0, -1.25, 0, 0, 1.25]);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf.axes); gl.bufferData(gl.ARRAY_BUFFER, ax, gl.STATIC_DRAW);
  const loc = {
    p: gl.getAttribLocation(prog, 'p'), n: gl.getAttribLocation(prog, 'n'), ph: gl.getAttribLocation(prog, 'ph'),
    mvp: gl.getUniformLocation(prog, 'mvp'), rot: gl.getUniformLocation(prog, 'rot'),
    cPos: gl.getUniformLocation(prog, 'cPos'), cNeg: gl.getUniformLocation(prog, 'cNeg'),
    lp: gl.getAttribLocation(lprog, 'p'), lmvp: gl.getUniformLocation(lprog, 'mvp'), lcol: gl.getUniformLocation(lprog, 'col'),
  };
  gl.enable(gl.DEPTH_TEST);
  let count = 0, yaw = 0.6, pitch = 0.35, raf = 0, visible = true, lastInput = -1e9, last = 0;
  const cPos = hex(colors.pos), cNeg = hex(colors.neg), axis = [...hex(colors.axis), 0.55];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  function draw() {
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { mvp, rot } = matrices(yaw, pitch, canvas.width / Math.max(1, canvas.height));
    gl.useProgram(lprog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.axes); gl.enableVertexAttribArray(loc.lp); gl.vertexAttribPointer(loc.lp, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(loc.lmvp, false, mvp); gl.uniform4fv(loc.lcol, axis);
    gl.drawArrays(gl.LINES, 0, 6);
    gl.disableVertexAttribArray(loc.lp);
    if (!count) return;
    gl.useProgram(prog);
    gl.uniformMatrix4fv(loc.mvp, false, mvp); gl.uniformMatrix3fv(loc.rot, false, rot);
    gl.uniform3fv(loc.cPos, cPos); gl.uniform3fv(loc.cNeg, cNeg);
    for (const [b, l, size] of [[buf.p, loc.p, 3], [buf.n, loc.n, 3], [buf.ph, loc.ph, 1]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }
  function loop(t) {
    raf = 0;
    const dt = Math.min(64, t - (last || t)); last = t;
    if (!reduceMotion && t - lastInput > 2500) yaw += dt * 0.00035;
    draw();
    if (visible && !reduceMotion && !document.hidden) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf && visible) { last = 0; raf = requestAnimationFrame(loop); } };

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); lastInput = performance.now(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    yaw += (e.clientX - drag.x) * 0.01; pitch = Math.max(-1.45, Math.min(1.45, pitch + (e.clientY - drag.y) * 0.01));
    drag.x = e.clientX; drag.y = e.clientY; lastInput = performance.now(); kick();
  });
  const end = () => { drag = null; lastInput = performance.now(); };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[e.key];
    if (!k) return; e.preventDefault(); yaw += k[0]; pitch = Math.max(-1.45, Math.min(1.45, pitch + k[1])); lastInput = performance.now(); kick();
  });
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) kick(); });
  io.observe(canvas);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(() => kick()); ro.observe(canvas);

  return {
    setMesh(m) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.p); gl.bufferData(gl.ARRAY_BUFFER, m.positions, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.n); gl.bufferData(gl.ARRAY_BUFFER, m.normals, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.ph); gl.bufferData(gl.ARRAY_BUFFER, m.phase, gl.STATIC_DRAW);
      count = m.count; kick();
    },
    reset() { yaw = 0.6; pitch = 0.35; lastInput = performance.now(); kick(); },
    get triangles() { return count / 3; },
    destroy() {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', onVis);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
