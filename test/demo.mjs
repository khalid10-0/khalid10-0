// Tests the PUBLIC DEMO build exactly as GitHub Pages would serve it (under the /khalid10-0/ sub-path), in Edge via Playwright.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve('dist-demo'), PREFIX = '/khalid10-0/', PORT = 8137;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!p.startsWith(PREFIX)) { r.writeHead(404); return r.end(); }
  p = p.slice(PREFIX.length) || 'index.html'; if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);

let checks = 0, fails = 0; const ok = (n, c, e = '') => { checks++; if (!c) { fails++; console.log('  FAIL', n, e); } };
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const problems = [];
const sizes = { mobile: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1920, height: 1080 } };
fs.mkdirSync('test/shots-demo', { recursive: true });
for (const [name, size] of Object.entries(sizes)) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: name !== 'desktop', isMobile: name === 'mobile' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(m.text()); });
  await page.goto(`http://localhost:${PORT}${PREFIX}`, { waitUntil: 'networkidle' });
  ok(`${name}: menu shows demo session`, (await page.textContent('.menu-title')).includes('Demo session'));
  ok(`${name}: other sessions disabled`, (await page.$$('.num[disabled]')).length === 29);
  await page.screenshot({ path: `test/shots-demo/${name}-menu.png` });
  await page.click('.btn-red:has-text("Start")');
  await page.waitForSelector('.frame');
  for (let i = 0; i < 60 && !(await page.$('.menu')); i++) {
    await page.screenshot({ path: `test/shots-demo/${name}-${String(i).padStart(2, '0')}.png` });
    if (process.env.DEBUG) console.log(name, i, await page.evaluate(() => (document.querySelector('.titlebox')?.textContent || '?') + ' | ' + document.querySelector('.pct')?.textContent));
    if (await page.$('.answer-input')) {
      const en = await page.$eval('.big-text .en', (e) => e.textContent);
      const ans = { 'The house': 'Das Haus', 'The water': 'Das Wasser', 'The book': 'Das Buch', 'I like coffee.': 'Ich mag Kaffee.', 'Where is the station?': 'Wo ist der Bahnhof?' }[en];
      ok(`${name}: typed answer known (${en})`, !!ans);
      await page.fill('.answer-input', ans || 'x'); await page.keyboard.press('Enter');
    } else if (await page.$('.choice')) {
      const q = await page.$eval('.qtext', (e) => e.textContent);
      await page.click(`.choice:text-is("${{ 'Ich ... Wasser.': 'trinke', 'Das ist ... Buch.': 'ein' }[q]}")`);
    } else if (await page.$('.tile')) {
      const map = { 'Guten Morgen': 'Good morning', 'Guten Abend': 'Good evening', 'Gute Nacht': 'Good night', 'Auf Wiedersehen': 'Goodbye', 'Bis bald': 'See you soon', 'Ich heiße Anna.': 'My name is Anna.', 'Ich komme aus Berlin.': 'I come from Berlin.', 'Ich spreche Deutsch.': 'I speak German.' };
      for (const de of Object.keys(map)) {
        if (await page.$(`.col:first-child .tile:text-is("${de}")`)) { await page.click(`.col:first-child .tile:text-is("${de}")`); await page.click(`.col:last-child .tile:text-is("${map[de]}")`); }
      }
    }
    await page.click('.abtn.next');
  }
  ok(`${name}: finished the session and returned to the menu`, !!(await page.$('.menu')));
  const S = await page.evaluate(() => JSON.parse(localStorage.getItem('g2.progress.v2')));
  ok(`${name}: scores saved (scored drills 100%)`, ['3', '4', '5', '6', '7'].every((n) => S.drills[`0001:${n}`]?.best === 100), JSON.stringify(S.drills));
  await ctx.close();
}
await browser.close(); srv.close();
const bad = [...new Set(problems)].filter((p) => !/favicon/.test(p));
ok('no console errors / failed requests', bad.length === 0, bad.join('; '));
console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
