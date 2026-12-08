// DOM helpers and text helpers. No innerHTML with content.
import EN from './i18n/en.js';
import FR from './i18n/fr.js';

// Language: ?lang=fr|en (then remembered) > saved choice (localStorage tp.lang) > browser language (fr* -> French) > English.
export const DICTS = { en: EN, fr: FR };
const LANG_KEY = 'tp.lang';
function detectLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'fr' || q === 'en') { try { localStorage.setItem(LANG_KEY, q); } catch { /* private mode */ } return q; }
  try { const saved = localStorage.getItem(LANG_KEY); if (saved === 'fr' || saved === 'en') return saved; } catch { /* private mode */ }
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
  return String(langs[0]).toLowerCase().startsWith('fr') ? 'fr' : 'en';
}
export let LANG = detectLang();
let S = DICTS[LANG];
export function setLang(lang) {
  LANG = lang === 'fr' ? 'fr' : 'en';
  S = DICTS[LANG];
  try { localStorage.setItem(LANG_KEY, LANG); } catch { /* private mode */ }
  const url = new URL(location.href);
  if (url.searchParams.has('lang')) { url.searchParams.set('lang', LANG); history.replaceState(history.state, '', url); }
}
import { SOURCE_INDEX } from './data/sources.js';

export { S };
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(tag === 'svg' || attrs.__svg ? 'http://www.w3.org/2000/svg' : 'http://www.w3.org/1999/xhtml', tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === '__svg' || v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.setAttribute('class', v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
}
export const fmt = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
// **bold** -> <strong>
export function rich(text) {
  const frag = document.createDocumentFragment();
  text.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    if (part.startsWith('**')) frag.append(h('strong', { text: part.slice(2, -2) }));
    else if (part) frag.append(document.createTextNode(part));
  });
  return frag;
}
export function cites(ids = []) {
  if (!ids.length) return null;
  return h('span', { class: 'cites' }, ids.map((id) => h('a', {
    class: 'cite', href: `#/sources/${id}`, 'aria-label': `${S.app.sourcesLink} ${SOURCE_INDEX[id]}`,
  }, `[${SOURCE_INDEX[id]}]`)));
}
export const para = (b) => h('p', {}, rich(b.t), ' ', cites(b.src));

const ICONS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
  first: 'M17 6l-6 6 6 6M8 6v12',
  prev: 'M15 6l-6 6 6 6',
  reset: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4',
  swipe: 'M3 12h18M8 7l-5 5 5 5M16 7l5 5-5 5',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
};
export function icon(name) {
  const filled = name === 'play' || name === 'pause';
  return h('svg', { viewBox: '0 0 24 24', class: 'ico', 'aria-hidden': 'true', focusable: 'false' },
    h('path', { __svg: true, d: ICONS[name], fill: filled ? 'currentColor' : 'none', stroke: filled ? 'none' : 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
}
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Electrons in an orbital box, drawn as shapes: n = 0, 1 (spin up) or 2 (up + down).
const NS = 'http://www.w3.org/2000/svg';
function spinArrow(x, up) {
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', up ? `M${x} 15.5V3.5M${x - 2.6} 6.4L${x} 3.4l2.6 3` : `M${x} 2.5v12M${x - 2.6} 11.6l2.6 3 2.6-3`);
  return p;
}
export function spins(n) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 18 18');
  svg.setAttribute('class', 'spins');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  if (n >= 1) svg.append(spinArrow(n === 2 ? 5.6 : 9, true));
  if (n === 2) svg.append(spinArrow(12.4, false));
  return svg;
}
export function paintBox(box, n) {
  if (Number(box.dataset.n) === n) return;
  box.dataset.n = n;
  box.replaceChildren(...(n ? [spins(n)] : []));
  box.classList.toggle('full', n === 2);
}
