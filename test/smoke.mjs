// Plays EVERY lesson end-to-end in Edge via Playwright: solves each exercise with the original correct answers,
// then checks scores, saved progress, resume position, mistakes review, broken images/audio and console errors.
// Usage: node test/smoke.mjs [firstLesson] [lastLesson]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:8080/';
const FROM = Number(process.argv[2] || 1), TO = Number(process.argv[3] || 30);
const index = JSON.parse(fs.readFileSync('public/data/index.json', 'utf8'));
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const problems = [];
let checks = 0, fails = 0;
const ok = (name, cond, extra = '') => { checks++; if (!cond) { fails++; console.log('  FAIL', name, extra); } };
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400 && !/\.mp4$/.test(r.url()) && !/favicon/.test(r.url())) problems.push(`http ${r.status()} ${r.url()}`); });
await page.addInitScript(() => { window.__audio = null; HTMLMediaElement.prototype.play = function () { window.__audio = this.getAttribute('src'); return Promise.resolve(); }; });
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());

const results = [];
for (const entry of index.filter((l) => l.n >= FROM && l.n <= TO)) {
  const lesson = JSON.parse(fs.readFileSync(`public/data/lesson${entry.id}.json`, 'utf8'));
  const audioDe = {}, enDe = {}, deEn = {}, kAns = {}, cAns = {}, matchEn = {};
  for (const d of lesson.drills) {
    for (const o of [...(d.sets || []).flat(), ...(d.lines || [])]) { if (o.audio && o.de) audioDe[o.audio] = o.de; if (o.en && o.de) { (enDe[o.en] ||= []).push(o.de); deEn[o.de] = o.en; } }
    if (d.type === 'B' || d.type === 'M') for (const o of d.sets.flat()) matchEn[o.de] = o.en;
    for (const q of d.questions || []) kAns[q.text] = q.answer;
    for (const it of d.items || []) cAns[it.word] = it.answer;
  }
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.click(`.num:text-is("${String(entry.n).padStart(2, '0')}")`);
  await page.click('.btn-red:has-text("Start")');
  await page.waitForSelector('.frame');
  const seen = { steps: 0 };
  for (let guard = 0; guard < 400; guard++) {
    if (await page.$('.menu')) break;
    const isVideo = await page.$('video');
    if (isVideo) { await page.click('.abtn.next'); continue; }
    seen.steps++;
    if (await page.$('.answer-input')) {
      let answer;
      if (await page.$('.card .play.big')) {
        await page.waitForFunction(() => window.__audio, null, { timeout: 4000 }).catch(() => {});
        answer = audioDe[await page.evaluate(() => window.__audio)];
      } else { const en = await page.$eval('.big-text .en', (e) => e.textContent); answer = enDe[en]?.[0]; }
      ok(`L${entry.n} typed answer known`, !!answer);
      await page.evaluate(() => { window.__audio = null; });
      await page.fill('.answer-input', answer || 'x'); await page.keyboard.press('Enter');
      await page.click('.abtn.next');
    } else if (await page.$('.choice')) {
      const q = await page.$eval('.qtext', (e) => e.textContent); const a = kAns[q];
      ok(`L${entry.n} choice answer known`, !!a);
      await page.click(`.choice:text-is("${a}")`); await page.click('.abtn.next');
    } else if (await page.$('.imgc')) {
      const w = await page.$eval('.wordpill', (e) => e.textContent); const img = cAns[w];
      await page.waitForFunction(() => [...document.querySelectorAll('.imgc img')].every((i) => i.complete), null, { timeout: 4000 }).catch(() => {});
      const broken = await page.$$eval('.imgc img', (els) => els.filter((i) => !i.naturalWidth).length);
      ok(`L${entry.n} C images load`, broken === 0, String(broken));
      await page.click(`.imgc img[src="${img}"]`); await page.click('.abtn.next');
    } else if (await page.$('.tile')) {
      const left = await page.$$eval('.tile:nth-child(n)', (els) => els.filter((e) => e.closest('.col') && e.closest('.col').parentElement.firstElementChild === e.closest('.col')).map((e) => e.textContent));
      for (const de of left) {
        await page.click(`.col:first-child .tile:text-is("${de.replace(/"/g, '\\"')}")`);
        await page.click(`.col:last-child .tile:text-is("${(matchEn[de] || '').replace(/"/g, '\\"')}")`);
      }
      await page.click('.abtn.next');
    } else {
      const broken = await page.$$eval('.who img', (els) => els.filter((i) => i.complete && !i.naturalWidth).length);
      ok(`L${entry.n} avatars load`, broken === 0);
      await page.click('.abtn.next');
    }
    await page.waitForTimeout(20);
  }
  const S = await page.evaluate(() => JSON.parse(localStorage.getItem('g2.progress.v2')));
  const scored = lesson.drills.filter((d) => ['C', 'D', 'E', 'F', 'G', 'K', 'L', 'B', 'M'].includes(d.type));
  const bad = scored.filter((d) => (S.drills[`${entry.id}:${d.n}`]?.best ?? -1) !== 100);
  ok(`L${entry.n} all scored drills 100%`, bad.length === 0, bad.map((d) => `${d.n}${d.type}=${S.drills[`${entry.id}:${d.n}`]?.best}`).join(','));
  ok(`L${entry.n} every drill has a saved result`, lesson.drills.every((d) => S.drills[`${entry.id}:${d.n}`]));
  ok(`L${entry.n} marked done and no leftover mistakes`, S.done[entry.id] && Object.keys(S.mistakes).length === 0);
  results.push(`${String(entry.n).padStart(2, '0')} ${entry.title}: steps=${seen.steps} drills=${lesson.drills.length}`);
}

// resume + mistakes review on lesson 3
console.log('# resume / mistakes');
await page.goto(BASE, { waitUntil: 'networkidle' }); await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
await page.click('.num:text-is("03")'); await page.click('.btn-red:has-text("Start")'); await page.waitForSelector('.frame');
for (let i = 0; i < 6; i++) await page.click('.abtn:has-text("Next Workout")'); // jump into the exercises
await page.waitForTimeout(150);
const before = await page.evaluate(() => document.querySelector('.titlebox')?.textContent);
if (await page.$('.answer-input')) { await page.fill('.answer-input', 'falsch'); await page.keyboard.press('Enter'); await page.click('.abtn.next'); }
await page.click('.tb:has-text("Menu")'); await page.waitForSelector('.menu');
ok('menu offers Continue after leaving mid-lesson', !!(await page.$('.btn-red:has-text("Continue")')));
await page.click('.btn-red:has-text("Continue")'); await page.waitForSelector('.frame');
const after = await page.evaluate(() => document.querySelector('.titlebox')?.textContent);
ok('Continue returns to the same exercise', before === after, `${before} / ${after}`);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.menu');
const hasReview = await page.$('.linkbtn:has-text("Review mistakes")');
ok('wrong answer is remembered across reload and offered for review', !!hasReview);
if (hasReview) { await hasReview.click(); await page.waitForSelector('.frame'); ok('review opens the original exercise screen', !!(await page.$('.answer-input'))); }

await browser.close();
console.log(results.join('\n'));
const real = [...new Set(problems)];
ok('no console errors / broken media requests', real.length === 0, '\n' + real.slice(0, 12).join('\n'));
console.log(`\n${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
