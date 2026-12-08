// Checks that en.js and fr.js have exactly the same keys, 118 names each, and the same citation ids / placeholders.
import EN from '../js/i18n/en.js';
import FR from '../js/i18n/fr.js';
let fails = 0;
const ok = (n, c, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`); if (!c) fails++; };
function keys(o, p = '') {
  const out = [];
  if (Array.isArray(o)) o.forEach((v, i) => out.push(...keys(v, `${p}[${i}]`)));
  else if (o && typeof o === 'object') for (const k of Object.keys(o)) out.push(...keys(o[k], p ? `${p}.${k}` : k));
  else out.push(p);
  return out;
}
const ke = keys(EN), kf = keys(FR);
ok('same keys in en and fr', JSON.stringify(ke) === JSON.stringify(kf), `en ${ke.length}, fr ${kf.length}; diff: ${[...ke.filter((k) => !kf.includes(k)), ...kf.filter((k) => !ke.includes(k))].join(', ')}`);
ok('en has 118 names', EN.names.length === 118, String(EN.names.length));
ok('fr has 118 names', FR.names.length === 118, String(FR.names.length));
const get = (o, path) => path.replace(/\[(\d+)\]/g, '.$1').split('.').reduce((a, k) => a?.[k], o);
const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
const badPh = ke.filter((k) => ph(get(EN, k)) !== ph(get(FR, k)));
ok('same {placeholders} per key', badPh.length === 0, badPh.join(', '));
const empty = kf.filter((k) => typeof get(FR, k) === 'string' && !get(FR, k).trim());
ok('no empty French text', empty.length === 0, empty.join(', '));
const want = { 1: 'Hydrogène', 2: 'Hélium', 7: 'Azote', 11: 'Sodium', 19: 'Potassium', 74: 'Tungstène', 80: 'Mercure', 71: 'Lutécium', 117: 'Tennesse' };
const badN = Object.entries(want).filter(([z, n]) => FR.names[z - 1] !== n);
ok('official French names (Hydrogène, Hélium, Azote, Sodium, Potassium, Tungstène, Mercure, Lutécium, Tennesse)', badN.length === 0, badN.map(([z]) => `${z}=${FR.names[z - 1]}`).join(', '));
ok('French spiral label says it is alternative', /représentation alternative/i.test(FR.spiral.warning) && /pas de la science reconnue/i.test(FR.spiral.warning));
ok('Klechkowski and Aufbau named in French', /Klechkowski/.test(JSON.stringify(FR)) && /Aufbau/.test(JSON.stringify(FR)));
console.log(`\n${fails ? 'FAILED ' + fails : 'ALL PASS'}`);
process.exit(fails ? 1 : 0);
