// Visual test with Playwright (Microsoft Edge): screenshots of every screen type at mobile / tablet / desktop sizes.
// Usage: node test/visual.mjs [lessonNumber=3] [outDir]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'http://localhost:8080/';
const LESSON = Number(process.argv[2] || 3);
const OUT = path.resolve(process.argv[3] || 'test/shots-visual');
fs.mkdirSync(OUT, { recursive: true });
const SIZES = { mobile: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1920, height: 1080 } };

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const problems = [];
for (const [name, size] of Object.entries(SIZES)) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: name === 'mobile' ? 2 : 1, hasTouch: name !== 'desktop', isMobile: name === 'mobile' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${name} pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${name} console: ${m.text()}`); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.click(`.num:has-text("${String(LESSON).padStart(2, '0')}")`);
  await page.screenshot({ path: path.join(OUT, `${name}-menu.png`) });
  await page.click('.btn-red:has-text("Start")');
  await page.waitForSelector('.frame');
  let idx = 0;
  const shot = async (label) => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(OUT, `${name}-${String(idx).padStart(2, '0')}-${label}.png`) }); };
  // walk every unit with "Next Workout"; for typing screens also capture a wrong answer
  for (let guard = 0; guard < 25; guard++) {
    const title = await page.evaluate(() => document.querySelector('.titlebox')?.textContent || (document.querySelector('video') ? 'video' : 'x'));
    const label = title.replace(/[^A-Za-z]+/g, '-').slice(0, 24);
    await shot(label);
    if (await page.$('.answer-input')) {
      await page.fill('.answer-input', 'Hallo'); await page.keyboard.press('Enter');
      await shot(label + '-checked');
    }
    if (await page.$('.convo-list .play') && /Advanced/.test(title)) { await page.click('button:has-text("Start")'); await page.waitForTimeout(300); await shot(label + '-running'); }
    const last = !(await page.$('.abtn:has-text("Next Workout"):not([disabled])'));
    idx++;
    await page.click('.abtn:has-text("Next Workout")');
    await page.waitForTimeout(150);
    if (await page.$('.menu')) break;
  }
  await ctx.close();
}
await browser.close();
console.log('screenshots:', fs.readdirSync(OUT).length, '| problems:', problems.length);
problems.slice(0, 10).forEach((p) => console.log(p));
