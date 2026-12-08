// Bilingual checks (v0.3.0): default language, ?lang=, saved choice, toggle, reload, html lang, no leftover English in FR.
// Usage: node tests/lang.mjs [baseURL]
import { chromium } from 'playwright-core';
import EN from '../js/i18n/en.js';
import FR from '../js/i18n/fr.js';
const BASE = process.argv[2] || 'http://localhost:38631/';
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const VPS = [
  { tag: '412x915', viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true },
  { tag: '915x412', viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true },
  { tag: '1440x900', viewport: { width: 1440, height: 900 } },
];
const PAGES = ['', '#/step/1', '#/step/2', '#/step/3', '#/step/4', '#/step/5', '#/spiral', '#/sources'];

// Visible text of the page (body + aria-labels + title), skipping the sources table (titles stay in their original language).
async function visibleText(page) {
  return page.evaluate(() => {
    const out = [document.title];
    const walk = (n) => {
      if (n.nodeType === 3) { if (n.textContent.trim() && !n.parentElement.closest('.src-table, script, style, noscript')) out.push(n.textContent.trim()); return; }
      if (n.nodeType !== 1) return;
      for (const a of ['aria-label', 'alt', 'title']) if (n.hasAttribute(a) && !n.closest('.src-table')) out.push(n.getAttribute(a));
      n.childNodes.forEach(walk);
    };
    walk(document.body);
    return out;
  });
}
// English phrases that must not appear in French mode: English strings that differ from the French ones, long enough to be distinctive.
const flat = (o, p = '') => (o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => flat(v, p ? `${p}.${k}` : k)) : [[p, o]]);
const frMap = Object.fromEntries(flat(FR));
const EN_ONLY = flat(EN).filter(([k, v]) => typeof v === 'string' && v !== frMap[k] && v.length >= 6 && !k.startsWith('names') && !/^ui\.(toFr|toEn)/.test(k)
  && !/^[0-9spdf ×=.]+$/.test(v)).map(([, v]) => v.replace(/\*\*/g, '').replace(/\s*\{\w+\}\s*/g, '|').split('|').map((x) => x.trim()).filter((x) => x.length >= 8)).flat();

for (const vp of VPS) {
  const t = vp.tag;
  // 1. Default from browser language
  for (const [loc, want] of [['fr-CA', 'fr'], ['fr-FR', 'fr'], ['en-US', 'en'], ['en-CA', 'en']]) {
    const ctx = await browser.newContext({ viewport: vp.viewport, locale: loc });
    const page = await ctx.newPage();
    await page.goto(BASE, { waitUntil: 'networkidle' });
    const lang = await page.evaluate(() => document.documentElement.lang);
    check(`${t} browser ${loc} -> ${want}`, lang.toLowerCase().startsWith(want), lang);
    await ctx.close();
  }
  // 2. ?lang= overrides, is remembered after the query is gone; toggle; reload keeps the choice
  const ctx = await browser.newContext({ viewport: vp.viewport, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE + '?lang=fr', { waitUntil: 'networkidle' });
  check(`${t} ?lang=fr -> French`, (await page.evaluate(() => document.documentElement.lang)) === 'fr-CA' && (await page.locator('h1').innerText()).includes('Pourquoi'));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  check(`${t} choice remembered (no query, English browser)`, (await page.evaluate(() => document.documentElement.lang)) === 'fr-CA');
  await page.goto(BASE + '#/step/3', { waitUntil: 'networkidle' });
  const tb = await page.locator('.lang-btn').evaluateAll((b) => b.map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  check(`${t} FR/EN toggle visible, buttons >= 44px`, tb.length === 2 && tb.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(tb));
  await page.locator('.slider').fill('24');
  await page.locator('.lang-btn[data-lang="en"]').click(); await page.waitForTimeout(300);
  const afterToggle = await page.evaluate(() => [document.documentElement.lang, location.hash, document.querySelector('.el-z')?.textContent, localStorage.getItem('tp.lang')]);
  check(`${t} toggle FR->EN keeps the step and the element (Z=24)`, afterToggle[0] === 'en' && afterToggle[1] === '#/step/3' && afterToggle[2] === '24' && afterToggle[3] === 'en', JSON.stringify(afterToggle));
  check(`${t} EN text after toggle`, (await page.locator('h1').innerText()).startsWith('Filling up'));
  await page.reload({ waitUntil: 'networkidle' });
  check(`${t} reload keeps English`, (await page.evaluate(() => document.documentElement.lang)) === 'en' && (await page.locator('.lang-btn[aria-pressed="true"]').innerText()) === 'EN');
  await page.locator('.lang-btn[data-lang="fr"]').click(); await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'networkidle' });
  check(`${t} reload keeps French`, (await page.evaluate(() => document.documentElement.lang)) === 'fr-CA' && (await page.locator('.lang-btn[aria-pressed="true"]').innerText()) === 'FR');
  await page.goto(BASE + '?lang=en', { waitUntil: 'networkidle' });
  check(`${t} ?lang=en overrides saved French`, (await page.evaluate(() => document.documentElement.lang)) === 'en');
  await page.locator('.lang-btn[data-lang="fr"]').click(); await page.waitForTimeout(200);
  check(`${t} toggle updates ?lang= in the URL`, new URL(page.url()).searchParams.get('lang') === 'fr', page.url());

  // 3. No leftover English in French mode, on every page; French element names
  const leftovers = [];
  for (const hash of PAGES) {
    await page.goto(BASE + '?lang=fr' + hash, { waitUntil: 'networkidle' }); await page.waitForTimeout(hash === '#/step/2' ? 2500 : 900);
    const texts = (await visibleText(page)).join('\n');
    for (const s of EN_ONLY) if (texts.includes(s)) leftovers.push(`${hash || 'home'}: "${s.slice(0, 50)}"`);
  }
  check(`${t} no leftover English in FR mode (${PAGES.length} pages, ${EN_ONLY.length} English phrases)`, leftovers.length === 0, leftovers.slice(0, 4).join(' | '));
  await page.goto(BASE + '?lang=fr#/step/3', { waitUntil: 'networkidle' });
  const label = await page.locator('.visual .ptable .cell[data-z="26"]').getAttribute('aria-label');
  check(`${t} French element name (26 = Fer)`, label === '26 Fer', label);
  await page.locator('.visual .ptable .cell[data-z="26"]').click();
  check(`${t} French element card`, (await page.locator('.el-name').innerText()).includes('Fer'));
  await page.goto(BASE + '?lang=fr#/spiral', { waitUntil: 'networkidle' });
  check(`${t} FR spiral labelled alternative / not recognised science`, /Représentation alternative, pas de la science reconnue/.test(await page.locator('.warning').innerText()));
  // Offline in French
  await page.goto(BASE + '?lang=fr', { waitUntil: 'networkidle' }); await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await page.waitForTimeout(400);
  await ctx.setOffline(true);
  await page.goto(BASE + '#/step/2', { waitUntil: 'load' }).catch(() => {});
  await page.waitForTimeout(2500);
  check(`${t} offline keeps French`, (await page.evaluate(() => document.documentElement.lang)) === 'fr-CA' && (await page.locator('h1').innerText()).includes('Deux'));
  await ctx.setOffline(false);
  check(`${t} console clean`, errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
