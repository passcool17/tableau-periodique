// Magnifier for the periodic table on touch screens: put a finger on the table (or slide it) and a
// loupe above the finger shows the nearby elements at >= 48 px. Lift the finger to pick the element in the ring.
// Inside a sideways scroller, a quick sideways swipe scrolls instead. A mouse keeps the plain click.
import { h } from './ui.js';

const LOUPE = 184;  // px, loupe diameter
const GAP = 28;     // px between finger and loupe
const MAG = 2.4;    // magnification

export function attachMagnifier(table, { onPick, label }) {
  const grid = table.el;
  const content = h('div', { class: 'loupe-content' });
  const loupe = h('div', { class: 'loupe', 'aria-hidden': 'true' }, content, h('div', { class: 'loupe-ring' }));
  loupe.hidden = true;
  document.body.append(loupe);
  const scroller = grid.closest('.scroll-x');
  let clone = null, shown = false, currentZ = 0, pid = null, pending = null, suppressClick = false;

  function build() {
    clone = grid.cloneNode(true);
    clone.classList.add('loupe-grid');
    clone.removeAttribute('role'); clone.removeAttribute('aria-label');
    clone.querySelectorAll('.cell').forEach((c) => { c.removeAttribute('aria-label'); c.removeAttribute('aria-current'); c.removeAttribute('tabindex'); });
    const r = grid.getBoundingClientRect();
    clone.style.width = `${r.width * MAG}px`;
    clone.style.height = `${r.height * MAG}px`;
    content.replaceChildren(clone);
  }

  function nearest(x, y) {
    let best = 0, bd = Infinity;
    table.cells.forEach((c, i) => {
      const r = c.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
      if (d < bd) { bd = d; best = i + 1; }
    });
    return best;
  }


  // Where to put the loupe: it must not cover the top bar, the step title and key text, the 18/32 toggle,
  // the player controls or the Back/Next bar. Candidates, in order of preference: above the finger, below the finger,
  // pushed up so its bottom sits just above the controls under the table, pushed down just under the title/toggle,
  // then to the right or left of the finger. The first candidate that is on screen and clear of those wins;
  // otherwise the one covering the smallest area of them.
  function obstacles() {
    const list = [];
    document.querySelectorAll('.bar, .step-head, .shape > .seg, .player, .stepnav').forEach((e) => {
      if (!e.offsetParent && getComputedStyle(e).position !== 'sticky') return;
      const r = e.getBoundingClientRect();
      if (r.width && r.height && r.bottom > 0 && r.top < innerHeight) list.push(r);
    });
    return list;
  }
  const area = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  function covered(lx, ly, obs) {
    const box = { left: lx - 6, right: lx + LOUPE + 6, top: ly - 6, bottom: ly + LOUPE + 6 };
    return obs.reduce((n, r) => n + area(box, r), 0);
  }
  function place(x, y) {
    const obs = obstacles();
    const grid = (scroller || table.el).getBoundingClientRect();
    const clampX = (v) => Math.max(8, Math.min(innerWidth - LOUPE - 8, v));
    const cx = clampX(x - LOUPE / 2);
    const cands = [[cx, y - GAP - LOUPE], [cx, y + GAP]];
    const under = obs.filter((r) => r.top >= grid.bottom - 4).map((r) => r.top);
    if (under.length) cands.push([cx, Math.min(...under) - 6 - LOUPE]);
    const aboveT = obs.filter((r) => r.bottom <= grid.top + 4).map((r) => r.bottom);
    if (aboveT.length) cands.push([cx, Math.max(...aboveT) + 6]);
    cands.push([x + GAP, y - LOUPE / 2], [x - GAP - LOUPE, y - LOUPE / 2]);
    let best = null;
    for (const [lx0, ly] of cands) {
      const lx = clampX(lx0);
      if (ly < 8 || ly + LOUPE > innerHeight - 8) continue;
      const c = covered(lx, ly, obs);
      if (c === 0) return [lx, ly];
      if (!best || c < best[2]) best = [lx, ly, c];
    }
    return best ? [best[0], best[1]] : [cx, Math.max(8, y + GAP)];
  }

  function show(x, y) {
    if (!shown) { build(); shown = true; loupe.hidden = false; grid.classList.add('lensing'); }
    const gr = grid.getBoundingClientRect();
    const [lx, ly] = place(x, y);
    loupe.style.transform = `translate(${Math.round(lx)}px, ${Math.round(ly)}px)`;
    const px = (x - gr.left) * MAG, py = (y - gr.top) * MAG;
    clone.style.transform = `translate(${(LOUPE / 2 - px).toFixed(1)}px, ${(LOUPE / 2 - py).toFixed(1)}px)`;
    const z = nearest(x, y);
    if (z !== currentZ) {
      currentZ = z;
      clone.querySelectorAll('.cell').forEach((c, i) => c.classList.toggle('lens', i + 1 === z));
    }
  }
  function hide() {
    shown = false; loupe.hidden = true; pid = null; grid.classList.remove('lensing');
    if (pending) { clearTimeout(pending.timer); pending = null; }
  }

  grid.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    pid = e.pointerId;
    suppressClick = true;
    const scrolls = scroller && scroller.scrollWidth > scroller.clientWidth + 2;
    if (scrolls) {
      // Wait a moment: a quick sideways swipe is a scroll, anything else opens the loupe.
      pending = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { pending = null; show(e.clientX, e.clientY); }, 160) };
    } else show(e.clientX, e.clientY);
  });
  grid.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    if (pending) {
      const dx = e.clientX - pending.x, dy = e.clientY - pending.y;
      if (Math.hypot(dx, dy) > 8) {
        if (Math.abs(dx) > Math.abs(dy)) { clearTimeout(pending.timer); pending = null; pid = null; suppressClick = false; return; } // scroll
        clearTimeout(pending.timer); pending = null;
      }
    }
    if (shown || !pending) { e.preventDefault(); show(e.clientX, e.clientY); }
  });
  grid.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pid) return;
    if (pending) { clearTimeout(pending.timer); pending = null; }
    if (!shown) show(e.clientX, e.clientY); // quick tap: show briefly, then pick
    const z = currentZ;
    setTimeout(hide, shown ? 120 : 0);
    if (z && onPick) onPick(z);
  });
  grid.addEventListener('pointercancel', (e) => { if (e.pointerId === pid) { hide(); suppressClick = false; } });
  // The click that follows the touch is swallowed, so the element under the finger is not picked a second time.
  // A mouse click or a keyboard activation (detail 0) is never swallowed.
  grid.addEventListener('click', (e) => {
    const touchClick = e.pointerType ? e.pointerType !== 'mouse' : e.detail !== 0;
    if (suppressClick && touchClick) { e.preventDefault(); e.stopPropagation(); }
    suppressClick = false;
  }, true);
  grid.classList.add('magnifiable');
  return { hint: label ? h('p', { class: 'small mag-hint', text: label }) : null, destroy() { hide(); loupe.remove(); } };
}
