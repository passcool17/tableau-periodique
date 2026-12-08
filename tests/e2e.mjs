// Light QA: 3 viewports, console clean, 3D draws, player steps, blocks, long form, spiral, sources, offline.
// Usage: node tests/e2e.mjs [baseURL]   (server: npm run serve). Screenshots -> shots/
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
const BASE = process.argv[2] || 'http://localhost:38631/';
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const colors = (file) => Number(execFileSync('magick', [file, '-format', '%k', 'info:'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString());
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const VPS = [
  { tag: '412x915', viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625 },
  { tag: '915x412', viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625 },
  { tag: '1440x900', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
];
for (const vp of VPS) {
  const ctx = await browser.newContext({ viewport: vp.viewport, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  const shot = (n) => page.screenshot({ path: `shots/${vp.tag}-${n}.png` });
  const t = vp.tag;

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2800); // hero fill animation
  check(`${t} home h1`, (await page.locator('h1').innerText()).includes('periodic table'));
  check(`${t} home 118 cells`, (await page.locator('.ptable.mini .cell').count()) === 118);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(`${t} no horizontal page overflow (home)`, overflow <= 0, `${overflow}px`);
  await shot('home');

  // Step 1: 3D orbitals
  await page.goto(BASE + '#/step/1'); await page.waitForSelector('.orb-info strong');
  await page.locator('.seg-btn[data-l="d"]').click(); await page.waitForTimeout(600);
  const cv = page.locator('canvas.orb-canvas');
  const box = await cv.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(300);
  await cv.screenshot({ path: `shots/${t}-canvas-d.png` });
  const nC = colors(`shots/${t}-canvas-d.png`);
  check(`${t} 3D d orbital renders`, nC > 400, `${nC} colours`);
  check(`${t} 5 d orbital chips`, (await page.locator('.chips .chip').count()) === 5);
  await shot('orbital-d');
  await page.locator('.seg-btn[data-l="f"]').click(); await page.locator('.chips .chip').nth(3).click(); await page.waitForTimeout(600);
  check(`${t} 7 f orbital chips`, (await page.locator('.chips .chip').count()) === 7);
  if (t === '412x915') await shot('orbital-f');

  // Step 2
  await page.goto(BASE + '#/step/2'); await page.waitForTimeout(5000);
  check(`${t} capacity rows full`, (await page.locator('.cap .box.full').count()) === 16);
  if (t === '412x915') await shot('two-per-orbital');

  // Step 3: player
  await page.goto(BASE + '#/step/3'); await page.waitForSelector('.el-card .el-sym');
  await page.locator('.slider').fill('23');
  await page.locator('.player button[aria-label="Next element"]').click();
  check(`${t} player reaches Cr`, (await page.locator('.el-sym').innerText()) === 'Cr');
  check(`${t} Cr exception shown`, (await page.locator('.diff').innerText()).includes('3d⁵ 4s¹'));
  check(`${t} 24 cells lit`, (await page.locator('.visual .ptable .cell.on').count()) === 24);
  await shot('order-Cr');
  await page.locator('.player .primary').click(); await page.waitForTimeout(1600); await page.locator('.player .primary').click();
  const z = Number(await page.locator('.el-z').innerText());
  check(`${t} play advances`, z >= 25, `Z=${z}`);
  await page.locator('.visual .ptable .cell[data-z="57"]').click();
  check(`${t} tap La: 4f by rule, NIST differs`, (await page.locator('.el-last').innerText()).includes('4f') && (await page.locator('.diff').count()) === 1);
  await page.locator('.visual .ptable .cell[data-z="118"]').click();
  check(`${t} Og predicted note`, (await page.locator('.el-text .small').last().innerText()).includes('Not measured'));

  // Step 4: blocks
  await page.goto(BASE + '#/step/4'); await page.waitForSelector('.formula-text');
  await page.locator('.seg-btn[data-b="d"]').click(); await page.waitForTimeout(400);
  check(`${t} d formula = 10`, (await page.locator('.formula-text').innerText()).includes('5 orbitals × 2 electrons = 10'));
  const dCols = await page.evaluate(() => new Set([...document.querySelectorAll('.visual .ptable .cell.b-d')].map((c) => c.style.gridColumn)).size);
  check(`${t} d block is 10 columns wide`, dCols === 10);
  const widths = await page.evaluate(() => Object.fromEntries(['s', 'p', 'f'].map((b) => [b, new Set([...document.querySelectorAll(`.ptable .cell.b-${b}`)].filter((c) => c.dataset.z !== '2' && c.dataset.z !== '1').map((c) => c.style.gridColumn)).size])));
  check(`${t} s/p/f widths 2/6/14 (H, He aside)`, widths.s === 2 && widths.p === 6 && widths.f === 14, JSON.stringify(widths));
  check(`${t} row lengths listed`, (await page.locator('.periods li').allInnerTexts()).map((s) => s.split('= ')[1]).join(',') === '2,8,8,18,18,32,32');
  await shot('blocks-d');

  // Step 5: long form
  await page.goto(BASE + '#/step/5'); await page.waitForSelector('.shape');
  await page.locator('.shape .seg-btn').nth(1).click(); await page.waitForTimeout(400);
  const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.scroll-x.active .ptable')).gridTemplateColumns.split(' ').length);
  check(`${t} long form has 32 columns`, cols === 32);
  await shot('long-form');

  // Spiral
  await page.goto(BASE + '#/spiral'); await page.waitForSelector('.alt-spiral');
  check(`${t} spiral has 118 elements`, (await page.locator('.alt-el').count()) === 118);
  check(`${t} spiral warning shown`, (await page.locator('.warning').innerText()).includes('not mainstream science'));
  await page.locator('.alt-el').nth(25).click();
  check(`${t} spiral tap shows Fe`, (await page.locator('.el-pick').innerText()).includes('Iron'));
  await shot('spiral');
  await page.locator('.seg-btn[data-k="wave"]').click();
  check(`${t} wave view`, (await page.locator('.alt-wave .alt-el').count()) === 118);
  if (t !== '412x915') await shot('wave');


  // 0.2.0: touch magnifier (step 3), swipe hint + fit (step 5), spiral centre, drawn spin arrows
  const cdp = await ctx.newCDPSession(page);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const centre = async (sel) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  await page.goto(BASE + '#/step/3'); await page.waitForSelector('.el-card .el-sym');
  await page.locator('.slider').fill('1');
  if (vp.hasTouch) {
    const fe = await centre('.visual .ptable .cell[data-z="26"]');
    await touch('touchStart', fe.x, fe.y); await page.waitForTimeout(150);
    const loupeVisible = await page.locator('.loupe:not([hidden])').isVisible();
    const lens = await page.locator('.loupe .cell.lens').getAttribute('data-z');
    const cellPx = await page.evaluate(() => document.querySelector('.loupe .cell.lens')?.getBoundingClientRect().width || 0);
    await page.screenshot({ path: `shots/${t}-magnifier.png` });
    // slide to copper (29)
    const cu = await centre('.visual .ptable .cell[data-z="29"]');
    await touch('touchMove', cu.x, cu.y); await page.waitForTimeout(100);
    const lens2 = await page.locator('.loupe .cell.lens').getAttribute('data-z');
    await touch('touchEnd'); await page.waitForTimeout(300);
    const picked = await page.locator('.el-sym').innerText();
    const hidden = !(await page.locator('.loupe:not([hidden])').isVisible());
    check(`${t} touch magnifier shows loupe on Fe`, loupeVisible && lens === '26', `lens=${lens}`);
    check(`${t} magnifier cell >= 44px`, cellPx >= 44, `${cellPx.toFixed(1)}px`);
    check(`${t} slide to Cu then lift picks Cu`, lens2 === '29' && picked === 'Cu' && hidden, `lens=${lens2} picked=${picked} hidden=${hidden}`);
  }
  await page.locator('.visual .ptable .cell[data-z="26"]').click();
  check(`${t} mouse/tap click on cell still works`, (await page.locator('.el-sym').innerText()) === 'Fe');
  check(`${t} no text-character arrows in orbital boxes`, (await page.evaluate(() => [...document.querySelectorAll('.box')].every((b) => !/[↑↓]/.test(b.textContent)))) && (await page.locator('.box .spins').count()) > 0);

  // Step 5
  await page.goto(BASE + '#/step/5'); await page.waitForSelector('.shape');
  await page.locator('.shape .seg-btn').nth(1).click(); await page.waitForTimeout(500);
  const sw = await page.evaluate(() => { const h = document.querySelector('.swipe-hint'); const w = document.querySelector('.scroll-x.active');
    return { hint: !h.hidden, overflow: w.scrollWidth > w.clientWidth + 2, fade: w.classList.contains('more-right') }; });
  if (t === '412x915') {
    check(`${t} 32-col: swipe hint + fade shown`, sw.hint && sw.overflow && sw.fade, JSON.stringify(sw));
    await shot('long-form-swipe');
    await page.evaluate(() => { const w = document.querySelector('.scroll-x.active'); w.scrollLeft = w.scrollWidth; }); await page.waitForTimeout(300);
    check(`${t} swipe hint hides at the right end`, await page.locator('.swipe-hint').isHidden());
  } else check(`${t} 32-col: swipe hint shown exactly when it overflows`, sw.hint === sw.overflow && sw.fade === sw.overflow, JSON.stringify(sw));

  // Spiral centre spacing
  await page.goto(BASE + '#/spiral'); await page.waitForSelector('.alt-spiral');
  const sp = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.alt-spiral .alt-el')].map((g) => { const m = g.transform.baseVal.consolidate().matrix; return { x: m.e, y: m.f, r: +g.querySelector('circle').getAttribute('r') }; });
    let min = 1e9; for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) min = Math.min(min, Math.hypot(els[i].x - els[j].x, els[i].y - els[j].y) - els[i].r - els[j].r);
    return min;
  });
  check(`${t} spiral: gap between any two discs >= 6 units`, sp >= 6, `gap=${sp.toFixed(1)}`);

  // Sources
  await page.goto(BASE + '#/sources/nistasd'); await page.waitForSelector('.src-table');
  check(`${t} sources table rows`, (await page.locator('.src-table tbody tr').count()) >= 14);
  await shot('sources');

  // Touch target audit on visible interactive controls (cells and inline citations excluded).
  await page.goto(BASE + '#/step/3'); await page.waitForSelector('.player');
  const small = await page.evaluate(() => [...document.querySelectorAll('button, a.btn, input, .icon-btn, a.row')].filter((e) => !e.classList.contains('cell') && e.offsetParent)
    .map((e) => { const r = e.getBoundingClientRect(); return { e: e.className || e.tagName, w: r.width, h: r.height }; }).filter((r) => r.w < 44 || r.h < 44));
  check(`${t} touch targets >= 44px (controls)`, small.length === 0, JSON.stringify(small.slice(0, 4)));

  // Offline: SW controls page, then reload offline.
  await page.goto(BASE); await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await page.waitForTimeout(500);
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  await ctx.setOffline(true);
  await page.goto(BASE + '#/step/3', { waitUntil: 'load' }).catch(() => {});
  await page.waitForTimeout(800);
  const offOk = (await page.locator('.el-sym').count()) === 1;
  await page.goto(BASE + '#/step/1').catch(() => {}); await page.waitForTimeout(1200);
  const off3d = (await page.locator('.orb-info strong').count()) === 1;
  check(`${t} offline works (SW controlled=${controlled})`, controlled && offOk && off3d);
  await ctx.setOffline(false);

  check(`${t} console clean`, errors.length === 0, errors.slice(0, 5).join(' | '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
