// End-to-end test in a real browser (Playwright, Chromium):
//  1. layout: no zone overlaps or overflows at 7 landscape sizes, with a card selected
//  2. a full game played through the UI by following the «Consiglio» button,
//     with autosave → reload → «Riprendi» in the middle, and the Annals updated at the end
// Fails (exit 1) on any overlap, page error or broken flow. Run: npm run test:e2e
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const SIZES = [[568, 320], [667, 375], [740, 300], [844, 340], [932, 430], [1024, 600], [1440, 800]];
const OUT = join(ROOT, 'test', 'artifacts');

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(ROOT, path.endsWith('/') ? `${path}index.html` : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path) || '.html'] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0);
const URL_ = `http://localhost:${server.address().port}/index.html`;

const failures = [];
const fail = msg => { failures.push(msg); console.error('✗', msg); };
const ok = msg => console.log('✓', msg);

// Bounding boxes of the main zones, real card and button extents, and their pairwise overlaps.
const OVERLAPS = () => {
  const box = e => e.getBoundingClientRect();
  const span = els => els.length && els.map(box).reduce((a, r) => ({ left: Math.min(a.left, r.left), right: Math.max(a.right, r.right), top: Math.min(a.top, r.top), bottom: Math.max(a.bottom, r.bottom) }));
  const zones = { top: '#top', ewrap: '#ewrap', plate: '.plate', action: '#actside', me: '#me', table: '#table' };
  const b = Object.fromEntries(Object.entries(zones).map(([k, s]) => [k, box(document.querySelector(s))]));
  b.cards = span([...document.querySelectorAll('#hand .card')]);
  b.btns = span([...document.querySelectorAll('#acts .btn')]);
  const hit = (p, q) => p && q && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1;
  const pairs = [['top', 'ewrap'], ['top', 'plate'], ['top', 'action'], ['plate', 'action'], ['btns', 'cards'], ['action', 'cards'], ['ewrap', 'me'], ['ewrap', 'cards'], ['me', 'cards'], ['table', 'plate'], ['table', 'me'], ['table', 'cards'], ['ewrap', 'plate'], ['btns', 'me']];
  const out = pairs.filter(([p, q]) => hit(b[p], b[q])).map(p => p.join(' × '));
  for (const k of ['cards', 'btns', 'me', 'top']) if (b[k] && (b[k].bottom > innerHeight + 1 || b[k].right > innerWidth + 1 || b[k].left < -1)) out.push(`${k} fuori schermo`);
  const bar = document.querySelector('#top');
  if (bar.scrollWidth > bar.clientWidth + 1) out.push('barra in alto trabocca');
  return out;
};

const browser = await chromium.launch();
await mkdir(OUT, { recursive: true });

async function page(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => localStorage.setItem('regicide.coach.v2', '1'));
  const p = await ctx.newPage();
  p.on('pageerror', e => fail(`errore di pagina (${width}×${height}): ${e.message}`));
  return p;
}

const waitReady = p => p.waitForFunction(() =>
  !document.getElementById('end').hidden
  || document.querySelector('#acts button:not([disabled])')
  || (document.getElementById('status').textContent.startsWith('Para!') && !document.getElementById('jester').disabled), null, { timeout: 15000 });

// ── 1. Layout ────────────────────────────────────────────────
for (const [w, h] of SIZES) {
  const p = await page(w, h);
  await p.goto(URL_);
  await p.click('#go');
  await waitReady(p);
  await p.locator('#hand .card').last().click();
  const found = await p.evaluate(OVERLAPS);
  if (found.length) { fail(`${w}×${h}: ${found.join(', ')}`); await p.screenshot({ path: join(OUT, `overlap-${w}x${h}.png`) }); }
  else ok(`layout ${w}×${h} senza sovrapposizioni`);
  await p.context().close();
}

// ── 2. A full game through the UI, following the advisor ─────
{
  const p = await page(844, 390);
  await p.goto(URL_);
  await p.click('#go');
  let turns = 0, resumed = false;
  for (; turns < 400; turns++) {
    await waitReady(p);
    if (!(await p.locator('#end').isHidden())) break;
    const status = await p.textContent('#status');
    if (status.startsWith('Para!')) {
      const can = await p.locator('[data-cmd=defend]').isEnabled().catch(() => false);
      await p.click(can ? '[data-cmd=defend]' : '#jester');
    } else {
      await p.click('[data-cmd=advise]');
      const advice = await p.textContent('#preview');
      if (!advice.includes('✦')) fail(`il consiglio non mostra la spiegazione: «${advice}»`);
      if (await p.locator('#jester.hint').count() && /Giullare/.test(advice)) await p.click('#jester');
      else if (await p.locator('[data-cmd=play]').isEnabled()) await p.click('[data-cmd=play]');
      else await p.click('[data-cmd=yield]');
    }
    if (turns === 4 && !resumed) {
      await waitReady(p);
      const before = await p.textContent('#ename');
      await p.reload();
      if (!(await p.locator('#resume').isVisible())) fail('dopo il ricaricamento manca «Riprendi la battaglia»');
      await p.click('#resume');
      await waitReady(p);
      const after = await p.textContent('#ename');
      after === before ? ok(`ripresa dopo il ricaricamento (${after})`) : fail(`ripresa sbagliata: ${before} → ${after}`);
      resumed = true;
    }
  }
  const end = await p.textContent('#endBody');
  end ? ok(`partita completa in ${turns} turni: ${end.trim().split('\n')[0]}`) : fail('la partita non è arrivata alla fine');
  const annals = await p.evaluate(() => JSON.parse(localStorage.getItem('regicide.annals.v1')));
  annals?.official?.games === 1 ? ok(`annali aggiornati: record ${annals.official.best}, deposti ${annals.official.deposed}`) : fail('annali non aggiornati');
  await p.click('#annalsEnd');
  (await p.locator('#annals table').isVisible()) ? ok('annali mostrati') : fail('annali non mostrati');
  await p.screenshot({ path: join(OUT, 'end.png') });
}

await browser.close();
server.close();
console.log(failures.length ? `\n${failures.length} problemi` : '\ntutto ok');
process.exit(failures.length ? 1 : 0);
