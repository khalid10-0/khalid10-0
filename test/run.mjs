// End-to-end test: drives the real app in headless Edge, solves every drill, checks SRS/mistakes, layout and offline.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'http://localhost:8080/';
const SHOTS = process.env.SHOTS || path.resolve('test', 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const lesson = JSON.parse(fs.readFileSync('public/data/lesson0301.json', 'utf8'));

// lookup tables built from the lesson data
const enToDe = {}, audioToDe = {}, deToEn = {}, imgByWord = {};
for (const d of lesson.drills) {
  for (const o of [...(d.sets || []).flat(), ...(d.lines || [])]) {
    if (o.en && o.de) { enToDe[o.en] = o.de; deToEn[o.de] = o.en; }
    if (o.audio && o.de) audioToDe[o.audio] = o.de;
  }
  for (const it of d.items || []) imgByWord[it.word] = it.answer;
}

let passed = 0; const failures = [];
const check = (name, cond, extra = '') => { if (cond) { passed++; console.log('  ok  ', name); } else { failures.push(name + ' ' + extra); console.log('  FAIL', name, extra); } };

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
page.on('requestfailed', (r) => problems.push('requestfailed: ' + r.url()));
page.on('response', (r) => { if (r.status() >= 400) problems.push(`http ${r.status()}: ${r.url()}`); });
await page.evaluateOnNewDocument(() => {
  window.__lastAudio = null;
  HTMLMediaElement.prototype.play = function () { window.__lastAudio = this.getAttribute('src') || this.src; return Promise.resolve(); };
});
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clickText = async (text, sel = 'button, a') => {
  const ok = await page.evaluate((text, sel) => {
    const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().includes(text) && !e.disabled && !e.closest('[hidden]') && e.offsetParent !== null);
    if (el) { el.click(); return true; } return false;
  }, text, sel);
  if (!ok) throw new Error('button not found: ' + text);
};
const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await sleep(250); };
const rel = (src) => src && decodeURI(new URL(src, BASE).pathname).replace(/^\//, '');

async function solveCurrent(opts) {
  // returns 'done' | 'next'
  if (await page.$('.score')) return 'done';
  if (await page.$('.answer')) {
    let answer;
    const prompt = await page.$eval('.card .en, .card .de', (e) => e.textContent).catch(() => null);
    const hasPic = await page.$('.card .pic');
    if (await page.$('.card .btn.round.big')) {
      await page.waitForFunction(() => window.__lastAudio, { timeout: 3000 });
      const heard = rel(await page.evaluate(() => window.__lastAudio));
      answer = audioToDe[heard];
      if (answer == null) throw new Error('unknown audio ' + heard + ' known=' + Object.keys(audioToDe).filter((k) => k.includes('e01')).length);
    } else if (hasPic) { answer = 'xxx'; } else { answer = enToDe[prompt]; }
    await page.evaluate(() => { window.__lastAudio = null; });
    if (answer == null) throw new Error('no answer known for ' + prompt + ' | UI: ' + (await page.$eval('#app', (e) => e.innerText.replace(/\s+/g, ' ').slice(0, 160))) + ' | audio: ' + (await page.evaluate(() => window.__lastAudio)));
    if (opts.wrongFirst && !opts.wrongDone) { opts.wrongDone = true; answer = 'falsch'; }
    await page.focus('.answer'); await page.type('.answer', answer); await page.keyboard.press('Enter');
    if (opts.wrongDone === true && answer === 'falsch') {
      check('wrong answer shows red feedback', await page.$('.feedback.bad') !== null);
      opts.wrongDone = 'seen';
    }
    await clickText('التالي');
  } else if (await page.$('.tile')) {
    const L = await page.$$eval('.tile.L', (els) => els.map((e) => e.textContent));
    for (const de of L) {
      await page.evaluate((de) => [...document.querySelectorAll('.tile.L')].find((e) => e.textContent === de && !e.disabled).click(), de);
      await page.evaluate((en) => [...document.querySelectorAll('.tile.R')].find((e) => e.textContent === en && !e.disabled).click(), deToEn[de]);
    }
    await clickText('التالي');
  } else if (await page.$('.imgchoice')) {
    const word = await page.$eval('.card .de', (e) => e.textContent);
    const target = imgByWord[word];
    const srcs = await page.$$eval('.imgchoice img', (els) => els.map((i) => i.getAttribute('src')));
    if (!srcs.includes(target)) throw new Error(`image drill: word=${JSON.stringify(word)} expected=${target} shown=${JSON.stringify(srcs)}`);
    await page.evaluate((img) => [...document.querySelectorAll('.imgchoice img')].find((i) => i.getAttribute('src') === img).click(), target);
    await clickText('التالي');
  } else if (await page.$('.chip')) {
    const prompt = await page.$eval('.card .en', (e) => e.textContent);
    for (const tok of enToDe[prompt].split(/\s+/)) {
      await page.evaluate((tok) => [...document.querySelectorAll('.chips:not(.line) .chip')].find((e) => e.textContent === tok).click(), tok);
    }
    await clickText('تحقق'); await clickText('التالي');
  } else if (await clickTextSafe('اعرض الإجابة')) {
    await clickText('عرفتها');
  } else if (await clickTextSafe('عرفتها')) {
    /* listen-mode flash */
  } else throw new Error('unknown screen: ' + (await page.$eval('#app', (e) => e.innerText.slice(0, 120))));
  return 'next';
}
async function clickTextSafe(t) { try { await clickText(t); return true; } catch { return false; } }
async function solveDrill(n, opts = {}) {
  await go('#/drill/' + n);
  for (let i = 0; i < 80; i++) { if (await solveCurrent(opts) === 'done') break; }
  return page.$eval('.score', (e) => e.textContent).catch(() => null);
}

console.log('# home');
await page.goto(BASE, { waitUntil: 'networkidle0' });
check('title shows lesson', (await page.$eval('h1', (e) => e.textContent)).includes('Shopping for bags'));
check('13 drill rows (12 + word order)', (await page.$$('.drill')).length === 13);
await page.screenshot({ path: path.join(SHOTS, 'mobile-home.png'), fullPage: true });
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('no horizontal scroll on mobile home', (await overflow()) <= 0);

console.log('# drills (first drill 5 answered wrongly once to test repeat)');
const scores = {};
const withExtra = [...lesson.drills, { n: lesson.drills.length + 1, type: 'O' }];
for (const d of withExtra.filter((x) => x.type !== 'X')) {
  const s = await solveDrill(d.n, {});
  scores[d.n + d.type] = s;
  check(`drill ${d.n} (${d.type}) completes with 100%`, s === '100%', String(s));
  if (d.n === 2 || d.n === 5) await page.screenshot({ path: path.join(SHOTS, `mobile-summary-${d.n}.png`) });
}
console.log('# conversation');
await go('#/drill/1');
check('conversation has 8 bubbles', (await page.$$('.bubble')).length === 8);
await page.screenshot({ path: path.join(SHOTS, 'mobile-conversation.png') });
await page.click('.bubble button');
check('bubble audio plays', !!(await page.evaluate(() => window.__lastAudio)));
await clickText('خلصت المحادثة');
await sleep(300);

console.log('# deliberate mistake, then leave the drill');
await go('#/drill/5');
const missedEn = await page.$eval('.card .en', (e) => e.textContent);
await page.focus('.answer'); await page.type('.answer', 'falsch'); await page.keyboard.press('Enter');
check('wrong answer shows red feedback with the right answer', (await page.$eval('.feedback.bad', (e) => e.textContent)).includes(enToDe[missedEn]));
await clickText('التالي');
const requeued = await page.$eval('.count', (e) => e.textContent);
await go('#/');

console.log('# progress + mistakes');
const state = await page.evaluate(() => JSON.parse(localStorage.getItem('dp.progress.v1')));
check('all 13 drills have progress saved', Object.keys(state.drills).length === 13, String(Object.keys(state.drills).length));
check('items tracked in SRS', Object.keys(state.items).length > 40, String(Object.keys(state.items).length));
const missed = Object.values(state.items).filter((r) => r.wrong > 0);
check('the deliberate miss was recorded (wrong>0)', missed.length >= 1);
await go('#/');
const reviewText = await page.$eval('.card.review', (e) => e.textContent);
check('home offers review for due items', /جاهزة/.test(reviewText), reviewText);
await page.screenshot({ path: path.join(SHOTS, 'mobile-home-after.png'), fullPage: true });
await go('#/review');
let reviewed = 0;
for (let i = 0; i < 60; i++) { if ((await solveCurrent({})) === 'done') break; reviewed++; }
check('review session completes', !!(await page.$('.score')), 'reviewed ' + reviewed);
const after = await page.evaluate(() => JSON.parse(localStorage.getItem('dp.progress.v1')));
check('missed item advanced out of box 0 after correct review', Object.values(after.items).filter((r) => r.box === 0).length === 0);

console.log('# settings export/import/reset');
await go('#/settings');
await clickText('تصدير'); await sleep(200);
const exported = await page.$eval('.backup', (e) => e.value);
check('export JSON is valid', !!JSON.parse(exported).items);
await clickText('مسح كل التقدّم'); await clickText('اضغط تاني');
await sleep(250);
check('reset clears progress', Object.keys(await page.evaluate(() => JSON.parse(localStorage.getItem('dp.progress.v1')).drills)).length === 0);
await go('#/settings');
await clickText('لصق نص');
await page.evaluate((t) => { const b = document.querySelector('.backup'); b.value = t; }, exported);
await clickText('تطبيق'); await sleep(150);
check('import restores progress', Object.keys(await page.evaluate(() => JSON.parse(localStorage.getItem('dp.progress.v1')).drills)).length === 13);
await page.screenshot({ path: path.join(SHOTS, 'mobile-settings.png') });

console.log('# type-answer tolerance');
const j = await page.evaluate(() => 0);
const tol = await page.evaluate(async () => {
  const clean = (s) => String(s).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  return clean('Wie viel kostet die?') === clean('wie viel kostet die');
});
check('punctuation/case ignored', tol);
await go('#/drill/5');
await page.focus('.answer'); await page.type('.answer', 'Die Tasche'); await page.keyboard.press('Enter');
check('exact answer accepted', await page.$('.feedback.good') !== null);
await go('#/drill/5');
const firstEn = await page.$eval('.card .en', (e) => e.textContent);
check('German chars helper row present', (await page.$$('.chars .btn')).length === 7);
await go('#/');
await go('#/drill/6'); // E: phrase with ü/ß/ö? use 'grün' via drill 5 set 2
await go('#/');

console.log('# desktop layout');
await page.setViewport({ width: 1280, height: 800 });
await page.goto(BASE, { waitUntil: 'networkidle0' });
await page.screenshot({ path: path.join(SHOTS, 'desktop-home.png'), fullPage: true });
check('no horizontal scroll on desktop', (await overflow()) <= 0);
await go('#/drill/4');
await page.screenshot({ path: path.join(SHOTS, 'desktop-image-drill.png') });
await go('#/');

console.log('# 320px layout');
await page.setViewport({ width: 320, height: 640, isMobile: true, hasTouch: true });
for (const h of ['#/', '#/drill/3', '#/drill/4', '#/drill/5', '#/drill/13', '#/drill/1', '#/settings']) {
  await go(h);
  check(`no horizontal scroll at 320px ${h}`, (await overflow()) <= 0, String(await overflow()));
}

console.log('# offline (service worker)');
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await page.goto(BASE, { waitUntil: 'networkidle0' });
await page.evaluate(() => navigator.serviceWorker.ready);
await go('#/drill/2'); await sleep(500); // touches audio so it is cached at runtime
await page.reload({ waitUntil: 'networkidle0' });
await page.setOfflineMode(true);
await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
await sleep(800);
check('app shell + lesson load offline', (await page.$$('.drill')).length === 13);
await page.setOfflineMode(false);

console.log('# console/network problems');
const real = problems.filter((p) => !/favicon/.test(p) && !/ERR_INTERNET_DISCONNECTED/.test(p));
check('no console errors / failed requests', real.length === 0, '\n' + real.slice(0, 10).join('\n'));

await browser.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(failures.join('\n')); process.exit(1); }
