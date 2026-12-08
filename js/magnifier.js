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

  function show(x, y) {
    if (!shown) { build(); shown = true; loupe.hidden = false; grid.classList.add('lensing'); }
    const gr = grid.getBoundingClientRect();
    const top = (scroller || grid).getBoundingClientRect().top;
    let lx = x - LOUPE / 2, ly = top - LOUPE - 10;
    if (ly < 8) ly = y + GAP; // no room above the table: put it under the finger
    lx = Math.max(8, Math.min(innerWidth - LOUPE - 8, lx));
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
