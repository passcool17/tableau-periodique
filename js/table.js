// The periodic table as a CSS grid of buttons. 18 columns (f rows apart) or 32 columns.
import { h, S } from './ui.js';
import { SYMBOLS } from './data/elements.js';
import { position, blockOf, ELEMENT_COUNT } from './aufbau.js';
import { attachMagnifier } from './magnifier.js';

export function createTable({ wide = false, mini = false, onPick, label, magnify } = {}) {
  const grid = h('div', { class: `ptable${mini ? ' mini' : ''}`, role: 'group', 'aria-label': label || S.home.tableLabel });
  const cells = [];
  for (let z = 1; z <= ELEMENT_COUNT; z++) {
    const b = blockOf(z);
    const el = h(mini ? 'span' : 'button', {
      class: `cell b-${b}`, 'data-z': z, 'data-block': b,
      ...(mini ? { 'aria-hidden': 'true' } : { type: 'button', 'aria-label': `${z} ${S.names[z - 1]}` }),
      onclick: onPick && !mini ? () => onPick(z) : null,
    }, h('span', { class: 'sym', text: SYMBOLS[z - 1] }));
    cells.push(el); grid.append(el);
  }
  const api = {
    el: grid,
    setWide(w) {
      grid.classList.toggle('wide', w);
      cells.forEach((c, i) => { const p = position(i + 1, w); c.style.gridColumn = p.col; c.style.gridRow = p.row; });
    },
    filled(upTo) { cells.forEach((c, i) => c.classList.toggle('on', i + 1 <= upTo)); },
    current(z) {
      cells.forEach((c, i) => { const cur = i + 1 === z; c.classList.toggle('cur', cur); if (!mini) c.setAttribute('aria-current', cur ? 'true' : 'false'); });
    },
    block(b) { grid.dataset.focus = b || ''; },
    cells,
  };
  api.setWide(wide);
  if (!mini) {
    // Touch: the loupe picks on release. Mouse and keyboard: the cell buttons.
    const m = attachMagnifier(tableEl(grid), { onPick, label: magnify });
    api.hint = m.hint;
    api.destroy = m.destroy;
  }
  return api;
}
const tableEl = (grid) => ({ el: grid, get cells() { return [...grid.children]; } });
