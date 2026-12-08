import { h, S, fmt, rich, para, cites, icon, reduceMotion } from './ui.js';
import { SYMBOLS } from './data/elements.js';
import { SOURCES } from './data/sources.js';
import { createTable } from './table.js';
import { createAltView } from './spiral.js';
import {
  ORDER, CAP, ORBITALS, ELEMENT_COUNT, idealConfig, realConfig, sameConfig, lastSub, blockOf, periodOf, boxes, configText, sup,
} from './aufbau.js';

export const VERSION = '0.1.0';
const view = document.getElementById('view');
const crumb = document.getElementById('crumb');
const homeLink = document.getElementById('home-link');
const status = document.getElementById('status');
const STEPS = S.steps;
const store = { get: (k) => { try { return localStorage.getItem(`tp.${k}`); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`tp.${k}`, v); } catch { /* private mode */ } } };
let cleanup = [];

document.title = S.app.name;
homeLink.setAttribute('aria-label', S.app.back);
homeLink.append(icon('back'));

// ---------- Home ----------
function renderHome() {
  crumb.textContent = '';
  homeLink.hidden = true;
  const last = Number(store.get('step')) || 0;
  const mini = createTable({ mini: true });
  mini.filled(ELEMENT_COUNT);
  mini.cells.forEach((c, i) => c.style.setProperty('--i', i));
  const legend = h('ul', { class: 'legend' }, ['s', 'p', 'd', 'f'].map((b) => h('li', { class: `b-${b}` }, h('span', { class: 'dot' }), S.home.legend[b])));
  const start = h('a', { class: 'btn primary', href: `#/step/${last > 1 ? last : 1}` }, last > 1 ? fmt(S.home.resume, { n: last }) : S.home.start, icon('next'));
  const steps = h('ol', { class: 'rows steps-list' }, STEPS.map((s, i) => h('li', {},
    h('a', { href: `#/step/${i + 1}`, class: 'row' },
      h('span', { class: 'num', 'aria-hidden': 'true', text: String(i + 1) }),
      h('span', { class: 'row-text' }, h('span', { class: 'row-title', text: s.title }), h('span', { class: 'row-sub', text: s.short })),
      icon('next')))));
  const extras = h('ul', { class: 'rows' }, ['spiral', 'sources'].map((k) => h('li', {},
    h('a', { href: `#/${k}`, class: 'row' },
      h('span', { class: 'row-text' }, h('span', { class: 'row-title', text: S.extras[k].title }), h('span', { class: 'row-sub', text: S.extras[k].short })),
      icon('next')))));
  view.replaceChildren(h('section', { class: 'home' },
    h('div', { class: 'hero' },
      h('h1', { text: S.home.title }),
      h('p', { class: 'lede' }, S.home.lede, ' ', cites(['xlens'])),
      h('figure', { class: 'hero-table', 'data-enter': reduceMotion() ? null : '' }, mini.el, legend),
      start),
    h('h2', { text: S.home.stepsTitle }), steps,
    h('h2', { text: S.home.extrasTitle }), extras));
}

// ---------- Step frame ----------
function stepFrame(i, visual) {
  const s = STEPS[i];
  store.set('step', String(i + 1));
  crumb.textContent = fmt(S.app.stepOf, { n: i + 1, total: STEPS.length });
  homeLink.hidden = false;
  const nav = h('nav', { class: 'stepnav', 'aria-label': crumb.textContent },
    i > 0 ? h('a', { class: 'btn ghost', href: `#/step/${i}` }, icon('back'), S.app.prev) : h('a', { class: 'btn ghost', href: '#/' }, icon('back'), S.app.back),
    i < STEPS.length - 1 ? h('a', { class: 'btn primary', href: `#/step/${i + 2}` }, S.app.next, icon('next')) : h('a', { class: 'btn primary', href: '#/' }, S.app.finish));
  view.replaceChildren(h('article', { class: `step step-${s.id}` },
    h('header', { class: 'step-head' }, h('h1', { text: s.title }), h('p', { class: 'key' }, rich(s.key))),
    h('div', { class: 'visual' }, visual),
    h('div', { class: 'step-body' }, s.body.map(para)),
    nav));
}

// ---------- Step 1: orbitals 3D ----------
const meshCache = new Map();
async function renderOrbitals(i) {
  const s = S.orbital;
  const canvas = h('canvas', { class: 'orb-canvas', tabindex: '0', role: 'img', 'aria-label': s.label });
  const info = h('p', { class: 'orb-info', 'aria-live': 'polite' });
  const note = h('p', { class: 'small' });
  const lTabs = h('div', { class: 'seg', role: 'group', 'aria-label': s.pick });
  const mTabs = h('div', { class: 'chips', role: 'group', 'aria-label': s.pick });
  const reset = h('button', { class: 'icon-btn', type: 'button', 'aria-label': s.reset }, icon('reset'));
  const stage = h('div', { class: 'orb-stage' }, canvas, reset);
  stepFrame(i, h('div', { class: 'orb' }, stage, lTabs, mTabs, info, note));
  const [{ SETS, buildOrbital, N_OF }, { createViewer }] = await Promise.all([import('./orbital.js'), import('./viewer.js')]);
  if (!canvas.isConnected) return; // user left while loading
  const css = getComputedStyle(document.documentElement);
  let viewer = null;
  try {
    viewer = createViewer(canvas, { colors: { pos: css.getPropertyValue('--phase-pos').trim(), neg: css.getPropertyValue('--phase-neg').trim(), axis: css.getPropertyValue('--muted').trim() }, reduceMotion: reduceMotion() });
  } catch (e) { console.warn('WebGL', e); }
  if (!viewer) { stage.replaceChildren(h('p', { class: 'warn', text: s.noWebgl })); }
  else cleanup.push(() => viewer.destroy());
  reset.addEventListener('click', () => viewer?.reset());
  let curL = 's';
  const choose = (l, idx = 0) => {
    curL = l;
    lTabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
    mTabs.replaceChildren(...SETS[l].map((o, k) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === idx), onclick: () => choose(l, k) }, orbName(o.id))));
    const o = SETS[l][idx];
    const key = o.id;
    if (!meshCache.has(key)) meshCache.set(key, buildOrbital(l, o.P, 40));
    viewer?.setMesh(meshCache.get(key));
    info.replaceChildren(h('strong', { text: `${N_OF[l]}${l} · ${s.shape[l]}` }), ' — ', l === 's' ? s.countOne : fmt(s.count, { n: ORBITALS[l], l }));
    note.replaceChildren(fmt(s.note, { n: N_OF[l], l }), ' ', cites(['libre66', 'orbitron']));
  };
  for (const l of 'spdf') lTabs.append(h('button', { type: 'button', class: `seg-btn b-${l}`, 'data-l': l, onclick: () => choose(l) }, l));
  choose(curL);
}
function orbName(id) {
  // "dx2-y2" -> d + subscript "x²−y²"
  const sub = id.slice(1).replace(/(\d)/g, (d) => sup(d)).replace(/-/g, '−');
  return sub ? h('span', {}, id[0], h('sub', { text: sub })) : id;
}

// ---------- Step 2: two per orbital ----------
function renderTwo(i) {
  const w = STEPS[i].widget;
  const rows = ['s', 'p', 'd', 'f'].map((l) => {
    const bx = Array.from({ length: ORBITALS[l] }, () => h('span', { class: 'box' }));
    return { l, bx, el: h('div', { class: `cap-row b-${l}` }, h('span', { class: 'cap-l', text: l }), h('span', { class: 'boxes' }, bx), h('span', { class: 'cap-eq', text: fmt(w.orbitals, { o: ORBITALS[l], w: CAP[l] }) })) };
  });
  const replay = h('button', { type: 'button', class: 'btn ghost small-btn' }, icon('reset'), w.replay);
  stepFrame(i, h('div', { class: 'cap', role: 'img', 'aria-label': w.label }, rows.map((r) => r.el), replay));
  let timer = 0;
  const paint = (r, e) => boxes(r.l, e).forEach((k, j) => { r.bx[j].textContent = k === 2 ? '↑↓' : k === 1 ? '↑' : ''; r.bx[j].classList.toggle('full', k === 2); });
  const run = () => {
    clearInterval(timer);
    if (reduceMotion()) { rows.forEach((r) => paint(r, CAP[r.l])); return; }
    const seq = rows.flatMap((r) => Array.from({ length: CAP[r.l] }, (_, e) => [r, e + 1]));
    rows.forEach((r) => paint(r, 0));
    let k = 0;
    timer = setInterval(() => { const [r, e] = seq[k++]; paint(r, e); if (k >= seq.length) clearInterval(timer); }, 140);
  };
  replay.addEventListener('click', run);
  cleanup.push(() => clearInterval(timer));
  run();
}

// ---------- Step 3: filling player ----------
function renderOrder(i) {
  const P = STEPS[i].player;
  let z = Number(store.get('z')) || 1, timer = 0;
  const table = createTable({ onPick: (n) => { stop(); set(n); } });
  const card = h('div', { class: 'el-card', 'aria-live': 'polite' });
  const ladder = h('div', { class: 'ladder', role: 'img', 'aria-label': P.ladder });
  const groups = ORDER.map((sub) => {
    const bx = Array.from({ length: ORBITALS[sub.l] }, () => h('span', { class: 'box' }));
    const el = h('span', { class: `lg b-${sub.l}` }, h('span', { class: 'lg-l', text: sub.key }), h('span', { class: 'boxes' }, bx));
    ladder.append(el);
    return { sub, bx, el };
  });
  const slider = h('input', { type: 'range', min: '1', max: String(ELEMENT_COUNT), value: String(z), 'aria-label': P.slider, class: 'slider' });
  const playBtn = h('button', { type: 'button', class: 'btn primary round', 'aria-label': P.play });
  const prevBtn = h('button', { type: 'button', class: 'btn ghost round', 'aria-label': P.prev }, icon('prev'));
  const nextBtn = h('button', { type: 'button', class: 'btn ghost round', 'aria-label': P.next }, icon('next'));
  const controls = h('div', { class: 'player' }, prevBtn, playBtn, nextBtn, slider);
  stepFrame(i, h('div', { class: 'order' }, table.el, controls, card, ladder));

  function set(n) {
    z = Math.max(1, Math.min(ELEMENT_COUNT, n));
    store.set('z', String(z));
    slider.value = String(z);
    table.filled(z); table.current(z);
    const ideal = idealConfig(z), real = realConfig(z), last = lastSub(z);
    const byKey = Object.fromEntries(ideal.map((x) => [x.key, x.e]));
    groups.forEach((g) => {
      const e = byKey[g.sub.key] || 0;
      boxes(g.sub.l, e).forEach((k, j) => { g.bx[j].textContent = k === 2 ? '↑↓' : k === 1 ? '↑' : ''; g.bx[j].classList.toggle('full', k === 2); });
      g.el.classList.toggle('reached', e > 0);
      g.el.classList.toggle('cur', g.sub.key === last.key);
    });
    const realLine = !real ? h('p', { class: 'small', text: P.predicted })
      : sameConfig(ideal, real) ? h('p', { class: 'small ok', text: P.realSame })
        : h('p', { class: 'diff' }, fmt(P.realDiff, { cfg: configText(real) }), ' ', cites(['nistasd']));
    card.replaceChildren(
      h('div', { class: `el-badge b-${blockOf(z)}` }, h('span', { class: 'el-z', text: String(z) }), h('span', { class: 'el-sym', text: SYMBOLS[z - 1] })),
      h('div', { class: 'el-text' },
        h('p', { class: 'el-name' }, h('strong', { text: S.names[z - 1] }), ' · ', fmt(P.period, { p: periodOf(z) }), ' · ', fmt(P.block, { b: blockOf(z) })),
        h('p', { class: 'el-last', text: fmt(P.lastWent, { sub: last.key }) }),
        h('p', { class: 'el-cfg' }, h('span', { class: 'small', text: `${P.rule}: ` }), configText(ideal)),
        realLine));
  }
  function stop() { clearInterval(timer); timer = 0; playBtn.replaceChildren(icon('play')); playBtn.setAttribute('aria-label', P.play); }
  function play() {
    if (z >= ELEMENT_COUNT) set(1);
    playBtn.replaceChildren(icon('pause')); playBtn.setAttribute('aria-label', P.pause);
    timer = setInterval(() => { if (z >= ELEMENT_COUNT) return stop(); set(z + 1); }, 700);
  }
  playBtn.addEventListener('click', () => (timer ? stop() : play()));
  prevBtn.addEventListener('click', () => { stop(); set(z - 1); });
  nextBtn.addEventListener('click', () => { stop(); set(z + 1); });
  slider.addEventListener('input', () => { stop(); set(Number(slider.value)); });
  cleanup.push(stop);
  stop(); set(z);
}

// ---------- Step 4: blocks ----------
function renderBlocks(i) {
  const s = STEPS[i];
  const table = createTable({ onPick: (n) => choose(blockOf(n)) });
  table.filled(ELEMENT_COUNT);
  const chips = h('div', { class: 'seg', role: 'group', 'aria-label': s.pick });
  const formula = h('div', { class: 'formula', 'aria-live': 'polite' });
  const periods = h('ul', { class: 'periods' });
  for (let p = 1; p <= 7; p++) {
    const subs = ORDER.filter((o) => ({ s: o.n, p: o.n, d: o.n + 1, f: o.n + 2 }[o.l] === p));
    const parts = subs.map((o) => `${o.key} ${CAP[o.l]}`).join(' + ');
    const total = subs.reduce((a, o) => a + CAP[o.l], 0);
    periods.append(h('li', { text: fmt(s.periodSum, { p, parts, total }) }));
  }
  function choose(b) {
    table.block(b);
    chips.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.b === b)));
    const o = ORBITALS[b];
    formula.replaceChildren(
      h('span', { class: `boxes big b-${b}` }, Array.from({ length: o }, () => h('span', { class: 'box full', text: '↑↓' }))),
      h('p', { class: 'formula-text' }, fmt(o === 1 ? s.formula : s.formulaPlural, { b: S.home.legend[b], o, w: CAP[b] })));
  }
  for (const b of 'spdf') chips.append(h('button', { type: 'button', class: `seg-btn b-${b}`, 'data-b': b, onclick: () => choose(b) }, b));
  stepFrame(i, h('div', { class: 'blocks' }, table.el, chips, formula, h('h2', { class: 'h3', text: s.periodsTitle }), periods));
  choose('p');
}

// ---------- Step 5: long form ----------
function renderShape(i) {
  const s = STEPS[i];
  const table = createTable({});
  table.filled(ELEMENT_COUNT);
  const wrap = h('div', { class: 'scroll-x', tabindex: '0', role: 'region', 'aria-label': S.home.tableLabel }, table.el);
  const b18 = h('button', { type: 'button', class: 'seg-btn', 'aria-pressed': 'true' }, s.toggle18);
  const b32 = h('button', { type: 'button', class: 'seg-btn', 'aria-pressed': 'false' }, s.toggle32);
  const set = (w) => { table.setWide(w); table.block(w ? 'f' : ''); wrap.classList.toggle('is-wide', w); b18.setAttribute('aria-pressed', String(!w)); b32.setAttribute('aria-pressed', String(w)); };
  b18.addEventListener('click', () => set(false)); b32.addEventListener('click', () => set(true));
  stepFrame(i, h('div', { class: 'shape' }, h('div', { class: 'seg' }, b18, b32), wrap, h('p', { class: 'done' }, rich(s.done))));
}

// ---------- Spiral / wave ----------
function renderSpiral() {
  const s = S.spiral;
  crumb.textContent = s.title; homeLink.hidden = false;
  const info = h('p', { class: 'el-pick', 'aria-live': 'polite', text: s.tapHint });
  let kind = 'spiral', viewEl;
  const holder = h('div', { class: 'alt-holder' });
  const how = h('p', { class: 'small' });
  const pick = (z) => { info.replaceChildren(h('strong', { text: `${z} ${SYMBOLS[z - 1]}` }), ` · ${S.names[z - 1]} · ${fmt(S.steps[2].player.period, { p: periodOf(z) })} · ${fmt(S.steps[2].player.block, { b: blockOf(z) })}`); viewEl.select(z); };
  const tabs = h('div', { class: 'seg', role: 'group' });
  const show = (k) => {
    kind = k;
    viewEl = createAltView(k, { label: k === 'spiral' ? s.label : s.waveLabel, onPick: pick });
    holder.replaceChildren(k === 'wave' ? h('div', { class: 'scroll-x', tabindex: '0', role: 'region', 'aria-label': s.waveLabel }, viewEl.el) : viewEl.el);
    how.textContent = k === 'spiral' ? s.spiralHow : s.waveHow;
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
  };
  for (const [k, label] of [['spiral', s.spiralTab], ['wave', s.waveTab]]) tabs.append(h('button', { type: 'button', class: 'seg-btn', 'data-k': k, onclick: () => show(k) }, label));
  view.replaceChildren(h('article', { class: 'step alt-page' },
    h('header', { class: 'step-head' }, h('h1', { text: s.title }), h('p', { class: 'warning', role: 'note' }, s.warning)),
    h('div', { class: 'visual' }, tabs, holder, how, info),
    h('div', { class: 'step-body' }, h('p', {}, s.intro, ' ', cites(s.introSrc)), h('p', {}, s.russell, ' ', cites(s.russellSrc))),
    h('nav', { class: 'stepnav' }, h('a', { class: 'btn ghost', href: '#/' }, icon('back'), S.app.back), h('a', { class: 'btn primary', href: '#/step/1' }, S.home.start))));
  show(kind);
}

// ---------- Sources ----------
function renderSources(focus) {
  const s = S.sources;
  crumb.textContent = s.title; homeLink.hidden = false;
  const used = {};
  STEPS.forEach((st, i) => st.body.forEach((b) => (b.src || []).forEach((id) => { (used[id] ||= new Set()).add(i + 1); })));
  [...S.spiral.introSrc, ...S.spiral.russellSrc].forEach((id) => (used[id] ||= new Set()).add(S.spiral.title));
  (used.xlens ||= new Set()).add(S.home.title.split('?')[0] + '?');
  const rows = SOURCES.map((src, k) => h('tr', { id: `src-${src.id}`, class: focus === src.id ? 'focus' : '' },
    h('td', { 'data-label': s.cols.n, text: String(k + 1) }),
    h('td', { 'data-label': s.cols.title }, h('span', { text: src.title }), used[src.id] ? h('span', { class: 'small used', text: ` ${s.usedIn}: ${[...used[src.id]].map((u) => (typeof u === 'number' ? fmt(S.app.stepOf, { n: u, total: STEPS.length }) : u)).join(', ')}` }) : null),
    h('td', { 'data-label': s.cols.org, text: src.org }),
    h('td', { 'data-label': s.cols.year, text: src.year }),
    h('td', { 'data-label': s.cols.link }, h('a', { href: src.url, target: '_blank', rel: 'noopener', class: 'ext' }, s.open, icon('ext')))));
  view.replaceChildren(h('article', { class: 'sources' },
    h('h1', { text: s.title }), h('p', { class: 'small', text: s.intro }),
    h('table', { class: 'src-table' },
      h('thead', {}, h('tr', {}, ['n', 'title', 'org', 'year', 'link'].map((c) => h('th', { scope: 'col', text: s.cols[c] })))),
      h('tbody', {}, rows))));
  if (focus) document.getElementById(`src-${focus}`)?.scrollIntoView({ block: 'center' });
}

// ---------- Router ----------
function route() {
  cleanup.forEach((f) => f()); cleanup = [];
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const [page, arg] = parts;
  if (page === 'step') {
    const n = Math.max(1, Math.min(STEPS.length, Number(arg) || 1)) - 1;
    [renderOrbitals, renderTwo, renderOrder, renderBlocks, renderShape][n](n);
  } else if (page === 'spiral') renderSpiral();
  else if (page === 'sources') renderSources(arg);
  else renderHome();
  if (!(page === 'sources' && arg)) window.scrollTo(0, 0);
  view.focus({ preventScroll: true });
}
addEventListener('hashchange', route);
route();

// ---------- Service worker ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    if (!navigator.serviceWorker.controller) {
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', (e) => { if (e.target.state === 'activated') status.textContent = S.app.offlineReady; }));
    }
  }).catch((e) => console.warn('SW', e));
  const hadController = !!navigator.serviceWorker.controller;
  let toastTimer = 0;
  new MutationObserver(() => { clearTimeout(toastTimer); if (status.textContent) toastTimer = setTimeout(() => { status.textContent = ''; }, 4000); }).observe(status, { childList: true, characterData: true, subtree: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) status.textContent = S.app.updated; });
}
