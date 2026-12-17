// German 2 — personal mobile port of the original desktop program.
// All content (texts, audio, images, video, order) comes from the original files; nothing is invented.
// Progress is stored on this device only (localStorage).

const STORE_KEY = 'g2.progress.v2';
const app = document.getElementById('app');

/* ---------------- helpers ---------------- */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el) el[k] = v;
    else if (v !== false) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) { if (kid == null || kid === false) continue; el.append(kid.nodeType ? kid : document.createTextNode(String(kid))); }
  return el;
}
const de = (t, c = '') => h('span', { class: 'de ' + c, lang: 'de', dir: 'ltr' }, t);
const en = (t, c = '') => h('span', { class: 'en ' + c, lang: 'en', dir: 'ltr' }, t);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pad2 = (n) => String(n).padStart(2, '0');

/* ---------------- persistence ---------------- */
let memoryOnly = false;
function load() {
  try { const j = JSON.parse(localStorage.getItem(STORE_KEY)); if (j && j.drills) return j; } catch { memoryOnly = true; }
  return { v: 2, pos: null, drills: {}, done: {}, mistakes: {}, last: 1 };
}
let S = load();
const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch { memoryOnly = true; } };
try { navigator.storage?.persist?.(); } catch { /* optional */ }

/* ---------------- data ---------------- */
let INDEX = [], THEME = {}, BGS = [];
const lessons = {};
async function getJSON(p) { const r = await fetch(p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); }
async function init() {
  INDEX = await getJSON('data/index.json');
  const t = await getJSON('data/theme.json'); THEME = t.theme; BGS = t.backgrounds;
}
async function getLesson(id) { return lessons[id] || (lessons[id] = await getJSON(`data/lesson${id}.json`)); }

/* ---------------- original screen colours (settings.ini) ---------------- */
const hex = (v, d) => (v ? '#' + String(v).replace(/^0x/i, '').padStart(6, '0') : d);
function lum(c) { const n = parseInt(c.slice(1), 16); const f = (x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f((n >> 8) & 255) + .0722 * f(n & 255); }
const readable = (bg) => (lum(bg) > .35 ? '#111111' : '#ffffff');
function palette(type) {
  const T = THEME, g = (k, d) => hex(T[k], d);
  const P = {
    A: { box: g('drillABox'), box2: g('drillAPlayButtonUp'), next: g('drillANextButtonUp') },
    B: { box: g('drillBBoxLineDark'), box2: g('drillBBoxLineLigth'), next: g('drillBNextButtonUp') },
    C: { box: '#222222', box2: '#444444', next: g('drillCNextButton', '#993300') },
    D: { box: g('drillDBox'), box2: g('drillDBox'), next: g('drillDNextButtonUp') },
    E: { box: g('drillEBox'), box2: g('drillEBox'), next: g('drillENextButtonUp') },
    F: { box: g('drillFBox'), box2: g('drillFPlayButtonUp'), next: g('drillFNextButtonUp') },
    G: { box: g('drillGBox'), box2: g('drillGPlayButtonUp'), next: g('drillGNextButtonUp') },
    H: { box: g('drillHBox'), box2: g('drillHBoxPicture'), next: g('drillHNextButtonUp') },
    K: { box: g('drillKBox'), box2: g('drillKBox'), next: g('drillKNextButtonUp') },
  }[type] || { box: '#3a3a3a', box2: '#e4161c', next: '#e4161c' };
  P.box ||= '#3a3a3a'; P.box2 ||= P.box; P.next ||= '#e4161c';
  return P;
}
function bgFor(type, i) {
  const t = type.toLowerCase();
  const list = BGS.filter((f) => f.startsWith(`33_0000_${t}01_`) && !f.endsWith('_0001.jpg'));
  const alt = BGS.filter((f) => f.startsWith('33_0000_h01_') && !f.endsWith('_0001.jpg'));
  const use = list.length ? list : alt.length ? alt : BGS.filter((f) => f.startsWith('33_0000_a01_') && !f.endsWith('_0001.jpg'));
  return use.length ? `media/common/${use[i % use.length]}` : null;
}

/* ---------------- audio ---------------- */
const player = new Audio();
let playingBtn = null;
function stopAudio() { try { player.pause(); } catch { /* noop */ } if (playingBtn) { playingBtn.classList.remove('playing'); playingBtn = null; } }
function play(src, btn) {
  return new Promise((resolve) => {
    if (!src) return resolve();
    stopAudio();
    if (btn) { btn.classList.add('playing'); playingBtn = btn; }
    const end = () => { if (btn) btn.classList.remove('playing'); resolve(); };
    player.onended = player.onerror = end;
    player.src = src;
    player.play().catch(end);
  });
}
const playBtn = (src, cls = '') => { const b = h('button', { class: 'play ' + cls, type: 'button', 'aria-label': 'Play' }, 'PLAY'); b.addEventListener('click', () => play(src, b)); return b; };

/* ---------------- answer checking ---------------- */
const clean = (s) => String(s).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const fold = (s) => clean(s).replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
const strip = (s) => clean(s).replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '');
function judge(user, answer, alts = []) {
  const order = { exact: 0, close: 1, wrong: 2 };
  const one = (a) => {
    if (clean(user) === clean(a)) return 'exact';
    const fu = fold(user), fa = fold(a), su = strip(user), sa = strip(a);
    return fu === fa || su === sa || fu === sa || su === fa ? 'close' : 'wrong';
  };
  return [answer, ...alts].map(one).sort((x, y) => order[x] - order[y])[0];
}

/* ---------------- steps (one screen of an exercise, in the original order) ---------------- */
function buildSteps(d) {
  const flat = () => d.sets.flat();
  switch (d.type) {
    case 'A': case 'N': return d.sets.map((items) => ({ kind: 'list', items }));
    case 'B': case 'M': return d.sets.map((pairs) => ({ kind: 'match', pairs }));
    case 'C': return d.items.map((it) => ({ kind: 'image', ...it }));
    case 'D': case 'E': return flat().map((w) => ({ kind: 'type', prompt: w.en, answer: w.de, alts: w.alts, item: w, answerAudio: w.audio }));
    case 'F': case 'G': return flat().map((w) => ({ kind: 'type', audio: w.audio, answer: w.de, alts: w.alts, item: w }));
    case 'L': return d.lines.map((l) => ({ kind: 'type', audio: l.audio, answer: l.de, alts: l.alts, item: l }));
    case 'K': return d.questions.map((q) => ({ kind: 'choose', q }));
    case 'H': return [{ kind: 'convo', mode: 'basic', lines: d.lines, speakers: d.speakers }, { kind: 'convo', mode: 'advanced', lines: d.lines, speakers: d.speakers }];
    case 'X': return [{ kind: 'xconvo', d }];
    default: return [];
  }
}
function wordsOf(d) {
  const out = [];
  const add = (a, b) => { if (a || b) out.push([a || '', b || '']); };
  (d.sets || []).flat().forEach((w) => add(w.de, w.en));
  (d.lines || []).forEach((l) => add(l.de, l.en));
  (d.items || []).forEach((it) => add(it.word, ''));
  (d.questions || []).forEach((q) => add(`${q.text} → ${q.answer}`, ''));
  const seen = new Set();
  return out.filter(([a, b]) => { const k = a + '|' + b; if (seen.has(k)) return false; seen.add(k); return true; });
}
function sequenceFor(lesson) {
  const v = Object.fromEntries(lesson.videos.map((x) => [x.type, x]));
  const seq = [];
  for (const t of ['intro', 'dialog']) if (v[t]?.exists) seq.push({ kind: 'video', type: t, file: v[t].file, title: t });
  for (const d of lesson.drills) seq.push({ kind: 'drill', drill: d });
  if (v.outro?.exists) seq.push({ kind: 'video', type: 'outro', file: v.outro.file, title: 'outro' });
  return seq;
}

/* ---------------- step renderers: return { node, answer?, next?, input?, typing?, items? } ---------------- */
function rList(step, ctx) {
  const rows = step.items.map((w) => h('div', { class: 'row' }, playBtn(w.audio), h('div', { class: 'txt' }, de(w.de), w.en ? h('span', { class: 'tr' }, en(w.en)) : null)));
  ctx.result(true);
  return { node: h('div', null, h('div', { class: 'titlebox' }, ctx.title), h('div', { class: 'box' }, rows)), noAnswer: true };
}

function rMatch(step, ctx) {
  const pairs = step.pairs, wrong = new Set();
  let matched = 0, sel = null, finished = false;
  const mk = (side, i) => { const b = h('button', { class: 'tile', type: 'button', dir: 'ltr', lang: side === 'L' ? 'de' : 'en' }, side === 'L' ? pairs[i].de : pairs[i].en); b.addEventListener('click', () => pick(side, i, b)); b.dataset.side = side; b.dataset.i = i; return b; };
  const left = pairs.map((_, i) => mk('L', i)), right = shuffle(pairs.map((_, i) => i)).map((i) => mk('R', i));
  const finish = () => { if (finished) return; finished = true; ctx.result(wrong.size === 0 && matched === pairs.length, pairs.filter((_, i) => wrong.has(i))); };
  function ok(a, b) { [a, b].forEach((x) => { x.disabled = true; x.classList.add('ok'); x.classList.remove('sel'); }); matched++; if (matched === pairs.length) finish(); }
  function pick(side, i, b) {
    if (b.disabled) return;
    if (!sel || sel.side === side) { sel?.b.classList.remove('sel'); sel = { side, i, b }; b.classList.add('sel'); return; }
    const first = sel; sel = null;
    if (first.i === i) ok(first.b, b);
    else { wrong.add(first.i); wrong.add(i); first.b.classList.remove('sel'); [first.b, b].forEach((x) => x.classList.add('bad')); setTimeout(() => [first.b, b].forEach((x) => x.classList.remove('bad')), 450); }
  }
  const node = h('div', null, h('div', { class: 'titlebox' }, ctx.title), h('div', { class: 'cols', dir: 'ltr', style: 'margin-top:6px' }, h('div', { class: 'col' }, left), h('div', { class: 'col' }, right)));
  return {
    node,
    answer() { pairs.forEach((_, i) => { wrong.add(i); }); node.querySelectorAll('.tile').forEach((t) => { if (!t.disabled) { t.classList.add('ok'); t.disabled = true; } }); matched = pairs.length; finish(); },
  };
}

function rImage(step, ctx) {
  const srcs = shuffle([step.answer, ...step.choices.filter((c) => c && c !== step.answer)]);
  let done = false;
  const btns = srcs.map((src) => { const b = h('button', { class: 'imgc', type: 'button', 'aria-label': 'Choose image' }, h('img', { src, alt: '' })); b.addEventListener('click', () => choose(src, b)); return b; });
  function choose(src, b) {
    if (done) return; done = true;
    const ok = src === step.answer;
    b.classList.add(ok ? 'ok' : 'bad'); if (!ok) btns[srcs.indexOf(step.answer)].classList.add('ok');
    ctx.result(ok, ok ? [] : [{ de: step.word }]);
  }
  return {
    node: h('div', { class: 'stage', style: 'gap:8px' }, h('div', { class: 'titlebox', style: 'border-radius:3px' }, ctx.title), h('div', { class: 'wordpill' }, de(step.word)), h('div', { class: 'imgs' }, btns)),
    answer() { if (!done) { done = true; btns[srcs.indexOf(step.answer)].classList.add('ok'); ctx.result(false, [{ de: step.word }]); } },
  };
}

function rChoose(step, ctx) {
  const q = step.q;
  const opts = shuffle([q.answer, ...q.choices.map((c) => c.text)]);
  let done = false;
  const btns = opts.map((t) => { const b = h('button', { class: 'choice', type: 'button', lang: 'de', dir: 'ltr' }, t); b.addEventListener('click', () => pick(t, b)); return b; });
  function pick(t, b) { if (done) return; done = true; const ok = t === q.answer; b.classList.add(ok ? 'ok' : 'bad'); if (!ok) btns[opts.indexOf(q.answer)].classList.add('ok'); ctx.result(ok); }
  return {
    node: h('div', { class: 'stage', style: 'gap:8px' }, h('div', { class: 'titlebox', style: 'border-radius:3px' }, ctx.title), h('div', { class: 'qtext', lang: 'de', dir: 'ltr' }, q.text), h('div', { class: 'choices' }, btns)),
    answer() { if (!done) { done = true; btns[opts.indexOf(q.answer)].classList.add('ok'); ctx.result(false); } },
  };
}

function rType(step, ctx) {
  const input = h('input', { type: 'text', class: 'answer-input', dir: 'ltr', lang: 'de', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, enterKeyHint: 'done', 'aria-label': 'Type your answer' });
  const verdict = h('div', { class: 'verdict', hidden: true, 'aria-live': 'polite' });
  let checked = false, first = true;
  const show = (ok, close) => {
    verdict.hidden = false; verdict.className = 'verdict ' + (ok ? 'good' : 'bad');
    verdict.replaceChildren(ok ? (close ? 'Correct — mind the special characters: ' : 'Correct') : 'The answer is: ', ok && !close ? null : de(step.answer));
  };
  const prompt = step.audio
    ? h('div', { class: 'card', style: 'display:flex;justify-content:center' }, playBtn(step.audio, 'big'))
    : h('div', { class: 'card' }, h('div', { class: 'big-text' }, en(step.prompt)));
  if (step.audio) setTimeout(() => { if (input.isConnected) play(step.audio); }, 250);
  const check = () => {
    if (checked) return true;
    const v = input.value.trim(); if (!v) { input.focus(); return false; }
    checked = true; input.disabled = true;
    const j = judge(v, step.answer, step.alts);
    show(j !== 'wrong', j === 'close'); ctx.result(j !== 'wrong' && first, j === 'wrong' || !first ? [step.item] : []);
    if (step.answerAudio) play(step.answerAudio);
    return false;
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!check()) return; ctx.advance(); } });
  return {
    node: h('div', { class: 'stage', style: 'gap:8px' }, h('div', { class: 'titlebox', style: 'border-radius:3px' }, ctx.title), prompt, input, verdict),
    input, typing: true,
    answer() { if (checked) return; checked = true; first = false; input.disabled = true; show(false); ctx.result(false, [step.item]); },
    next() { return check(); },
    focus() { setTimeout(() => input.focus({ preventScroll: true }), 60); },
  };
}

let recorder = null;
function rConvo(step, ctx) {
  const learner = step.lines.some((l) => l.speaker === 'User') ? 'User' : [...new Set(step.lines.map((l) => l.speaker))][1];
  const adv = step.mode === 'advanced';
  const rows = step.lines.map((l) => {
    const img = step.speakers?.[l.speaker];
    const row = h('div', { class: 'line' + (adv ? ' hidden-text' : '') },
      h('div', { class: 'who' }, img ? h('img', { src: img, alt: '' }) : null, l.speaker),
      h('div', { class: 'txt' }, de(l.de)), adv ? h('span') : playBtn(l.audio));
    return { row, l };
  });
  let running = false, stop = false;
  const turn = h('div', { class: 'turn', hidden: true });
  const start = h('button', { class: 'smallbtn', type: 'button' }, 'Start');
  start.addEventListener('click', async () => {
    if (running) { stop = true; stopAudio(); return; }
    running = true; stop = false; start.textContent = 'Stop';
    for (const x of rows) {
      if (stop) break;
      rows.forEach((y) => y.row.classList.remove('on')); x.row.classList.add('on'); x.row.scrollIntoView({ block: 'nearest' });
      if (x.l.speaker === learner) { x.row.classList.remove('hidden-text'); await learnerTurn(x); x.row.classList.add('hidden-text'); }
      else await play(x.l.audio);
    }
    rows.forEach((y) => y.row.classList.remove('on')); turn.hidden = true; running = false; start.textContent = 'Start';
  });
  function learnerTurn(x) {
    return new Promise((resolve) => {
      turn.hidden = false;
      const go = h('button', { class: 'smallbtn', type: 'button' }, 'Continue');
      const parts = [h('span', null, 'Your turn')];
      if (navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
        const rec = h('button', { class: 'recbtn', type: 'button', 'aria-label': 'Record' });
        let chunks = [], mr = null, url = null;
        const mine = h('button', { class: 'smallbtn', type: 'button', hidden: true }, 'Play');
        mine.addEventListener('click', () => { if (url) { player.src = url; player.play().catch(() => {}); } });
        rec.addEventListener('click', async () => {
          if (mr && mr.state === 'recording') { mr.stop(); rec.classList.remove('on'); return; }
          try {
            const st = await navigator.mediaDevices.getUserMedia({ audio: true }); chunks = []; mr = new MediaRecorder(st); recorder = mr;
            mr.ondataavailable = (e) => chunks.push(e.data);
            mr.onstop = () => { st.getTracks().forEach((t) => t.stop()); url = URL.createObjectURL(new Blob(chunks, { type: mr.mimeType })); mine.hidden = false; };
            mr.start(); rec.classList.add('on');
          } catch { rec.hidden = true; }
        });
        parts.push(rec, mine);
      }
      parts.push(playBtn(x.l.audio), go);
      turn.replaceChildren(...parts);
      go.addEventListener('click', () => { if (recorder?.state === 'recording') recorder.stop(); resolve(); });
    });
  }
  ctx.result(true);
  const title = adv ? 'Advanced conversation' : 'Basic conversation';
  return {
    node: h('div', null, h('div', { class: 'titlebox' }, title), h('div', { class: 'convo-list' }, rows.map((x) => x.row)), adv ? h('div', { class: 'row', style: 'justify-content:flex-start' }, start) : null, turn),
    noAnswer: true, cleanup() { stop = true; stopAudio(); if (recorder?.state === 'recording') recorder.stop(); },
  };
}

function rXConvo(step, ctx) {
  const d = step.d;
  const rows = d.lines.map((l) => {
    const img = d.speakers?.[l.speaker];
    return { l, row: h('div', { class: 'line' }, h('div', { class: 'who' }, img ? h('img', { src: img, alt: '' }) : null, l.speaker), h('div', { class: 'txt' }, de(l.de), l.en ? h('span', { class: 'tr' }, en(l.en)) : null), playBtn(l.audio)) };
  });
  let stop = false, running = false;
  const all = h('button', { class: 'play', type: 'button' }, 'PLAY ALL');
  all.addEventListener('click', async () => {
    if (running) { stop = true; stopAudio(); return; }
    running = true; stop = false;
    for (const x of rows) { if (stop) break; rows.forEach((y) => y.row.classList.remove('on')); x.row.classList.add('on'); x.row.scrollIntoView({ block: 'nearest' }); await play(x.l.audio); await wait(200); }
    rows.forEach((y) => y.row.classList.remove('on')); running = false;
  });
  ctx.result(true);
  return { node: h('div', null, h('div', { class: 'titlebox' }, ctx.title), h('div', { class: 'convo-list' }, h('div', { class: 'row' }, all), rows.map((x) => x.row))), noAnswer: true, cleanup() { stop = true; stopAudio(); } };
}

const RENDER = { list: rList, match: rMatch, image: rImage, choose: rChoose, type: rType, convo: rConvo, xconvo: rXConvo };

/* ---------------- session runner (the original screen frame) ---------------- */
let session = null;
function icon(label) { return label; }

async function openSession(units, opts) {
  stopAudio();
  session = { units, i: opts.i || 0, step: opts.step || 0, review: !!opts.review, lessonId: opts.lessonId, current: null, accents: false };
  await drawUnit();
}
function lessonFraction() {
  const s = session; if (s.review) return s.units.length ? (s.i) / s.units.length : 1;
  const u = s.units[s.i]; const steps = u.steps ? u.steps.length : 1;
  return Math.min(1, (s.i + (u.kind === 'drill' ? s.step / steps : 0)) / s.units.length);
}

async function drawUnit() {
  const s = session; s.current?.cleanup?.(); stopAudio();
  const unit = s.units[s.i];
  if (!unit) return finishSession();
  if (unit.kind === 'drill' && !unit.steps) unit.steps = buildSteps(unit.drill);
  if (unit.kind === 'drill' && s.step >= unit.steps.length) { s.step = unit.steps.length - 1; if (s.step < 0) s.step = 0; }
  if (!s.review) { S.pos = { lesson: s.lessonId, i: s.i, step: s.step }; S.last = Number(s.lessonId.slice(0, 2)); save(); }
  const type = unit.kind === 'drill' ? unit.drill.type : 'X';
  const P = palette(type), t = unit.kind === 'drill' ? unit.drill : null;
  const frame = h('div', { class: 'frame' });
  frame.style.setProperty('--box', P.box); frame.style.setProperty('--box-2', P.box2); frame.style.setProperty('--next', P.next);
  frame.style.setProperty('--box-text', readable(P.box)); frame.style.setProperty('--next-text', readable(P.next));
  const bg = unit.kind === 'drill' ? bgFor(type === 'H' ? (unit.steps[s.step]?.mode === 'advanced' ? 'h' : 'h') : type, s.step) : null;
  if (bg) frame.style.backgroundImage = `url("${bg}")`;
  const main = h('div', { class: 'main' }), stage = h('div', { class: 'stage' });
  main.append(stage);
  const pct = h('span', { class: 'pct' }), bar = h('i');
  const setPct = () => { const p = Math.round(lessonFraction() * 100); pct.textContent = `${p}% Complete`; bar.style.width = p + '%'; };
  setPct();
  const lessonNum = Number((unit.lessonId || s.lessonId).slice(0, 2));
  const accents = h('div', { class: 'accents', dir: 'ltr', hidden: true }, ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'].map((c) => h('button', { type: 'button', onpointerdown: (e) => e.preventDefault(), onclick: () => insertChar(c) }, c)));
  const accentsBtn = h('button', { class: 'tb', type: 'button', hidden: true, onclick: () => { s.accents = !s.accents; accents.hidden = !s.accents; accentsBtn.classList.toggle('on', s.accents); } }, 'Accents & shortcuts');
  const menuBtn = h('button', { class: 'tb', type: 'button', onclick: () => { s.current?.cleanup?.(); stopAudio(); toMenu(); } }, 'Menu');
  const topbar = h('div', { class: 'topbar' }, menuBtn, accentsBtn);
  const back = h('button', { class: 'abtn', type: 'button', onclick: () => goBack() }, 'Back');
  const answerB = h('button', { class: 'abtn', type: 'button' }, 'Answer');
  const nextB = h('button', { class: 'abtn next', type: 'button', onclick: () => onNext() }, 'Next');
  const wordsB = h('button', { class: 'abtn', type: 'button', onclick: () => showWords() }, 'Words');
  const workout = h('button', { class: 'abtn', type: 'button', onclick: () => goUnit(s.i + 1) }, 'Next Workout');
  const actions = h('div', { class: 'actions' }, back, answerB, nextB, wordsB, workout);
  const status = h('div', { class: 'statusbar' }, h('span', null, s.review ? 'Review' : `Session ${lessonNum}`), h('div', { class: 'progress' }, bar), pct);
  frame.append(topbar, main, accents, actions, status);
  app.replaceChildren(frame);

  let inputEl = null, r = null;
  function insertChar(c) { const i = inputEl && !inputEl.disabled ? inputEl : document.querySelector('.answer-input:not(:disabled)'); if (!i) return; i.setRangeText(c, i.selectionStart ?? i.value.length, i.selectionEnd ?? i.value.length, 'end'); i.focus(); }
  function showWords() {
    const list = t ? wordsOf(t) : [];
    const ov = h('div', { class: 'overlay' }, h('div', { class: 'sheet' }, h('h3', null, 'Words'), list.length ? list.map(([a, b]) => h('div', { class: 'words-row' }, de(a), b ? en(b) : null)) : h('p', { class: 'msg' }, 'No words for this screen.'), h('button', { class: 'smallbtn', type: 'button', style: 'margin-top:14px', onclick: () => ov.remove() }, 'Close')));
    frame.append(ov);
  }

  if (unit.kind === 'video') {
    accentsBtn.hidden = true; answerB.disabled = true; wordsB.disabled = true;
    const v = h('video', { controls: true, playsInline: true, preload: 'metadata', src: unit.file });
    const msg = h('p', { class: 'msg', hidden: true }, 'This video is not available.');
    v.addEventListener('error', () => { msg.hidden = false; v.hidden = true; });
    stage.append(h('div', { class: 'vwrap' }, v, msg));
    s.current = { cleanup() { v.pause(); } };
    frame.style.background = '#000';
    return;
  }

  // drill step
  const step = unit.steps[s.step];
  if (!step) { stage.append(h('p', { class: 'msg' }, 'Nothing to show here.')); return; }
  const ref = `${unit.lessonId || s.lessonId}:${unit.drill.n}:${unit.refs ? unit.refs[s.step] : s.step}`;
  const ctx = {
    title: unit.drill.title,
    result(ok, items) { // first answer wins for scoring; mistakes are remembered so the same screen can be repeated
      unit.results ||= {};
      if (!(s.step in unit.results)) unit.results[s.step] = ok;
      if (ok) delete S.mistakes[ref]; else S.mistakes[ref] = { lesson: unit.lessonId || s.lessonId, n: unit.drill.n, step: unit.refs ? unit.refs[s.step] : s.step };
      save();
    },
    advance: () => onNext(true),
  };
  r = RENDER[step.kind](step, ctx);
  s.current = r; inputEl = r.input || null;
  stage.append(r.node);
  accentsBtn.hidden = !r.typing; if (!r.typing) { accents.hidden = true; } else accents.hidden = !s.accents;
  if (r.noAnswer) answerB.disabled = true; else answerB.addEventListener('click', () => r.answer?.());
  r.focus?.();

  function onNext(fromEnter) { if (!fromEnter && r && r.next && r.next() === false) return; goStep(s.step + 1); }
}

async function goStep(n) {
  const s = session, unit = s.units[s.i];
  if (unit.kind === 'drill' && n < unit.steps.length) { s.step = n; return drawUnit(); }
  if (unit.kind === 'drill' && !s.review) recordDrill(unit);
  return goUnit(s.i + 1);
}
async function goBack() {
  const s = session;
  if (s.step > 0) { s.step--; return drawUnit(); }
  if (s.i > 0) { s.i--; const u = s.units[s.i]; if (u.kind === 'drill') { u.steps ||= buildSteps(u.drill); s.step = Math.max(0, u.steps.length - 1); } else s.step = 0; return drawUnit(); }
}
async function goUnit(i) {
  const s = session; const cur = s.units[s.i];
  if (cur?.kind === 'drill' && !s.review) recordDrill(cur);
  s.i = i; s.step = 0; return drawUnit();
}
function recordDrill(unit) {
  const key = `${unit.lessonId}:${unit.drill.n}`;
  const total = unit.steps.length, scored = Object.values(unit.results || {});
  const correct = scored.filter(Boolean).length;
  const d = S.drills[key] || { runs: 0, best: 0 };
  d.runs++; d.correct = correct; d.total = total; d.best = Math.max(d.best || 0, total ? Math.round((correct / total) * 100) : 100); d.last = Date.now();
  S.drills[key] = d; save();
}
function finishSession() {
  const s = session;
  if (!s.review) { S.done[s.lessonId] = true; S.pos = null; save(); }
  toMenu();
}
function toMenu() { if (location.hash === '#/' || location.hash === '') drawMenu(); else location.hash = '#/'; }

/* ---------------- menu ---------------- */
function mistakeUnits() {
  return Object.values(S.mistakes);
}
async function startLesson(id, resume) {
  const lesson = await getLesson(id);
  const seq = sequenceFor(lesson).map((u) => ({ ...u, lessonId: id }));
  const p = S.pos;
  await openSession(seq, resume && p && p.lesson === id ? { lessonId: id, i: Math.min(p.i, seq.length - 1), step: p.step } : { lessonId: id });
}
async function startReview() {
  const refs = mistakeUnits();
  if (!refs.length) return;
  const units = [];
  for (const m of refs) {
    const lesson = await getLesson(m.lesson); const drill = lesson.drills.find((d) => d.n === m.n); if (!drill) continue;
    const all = buildSteps(drill); if (!all[m.step]) continue;
    units.push({ kind: 'drill', drill, lessonId: m.lesson, steps: [all[m.step]], refs: [m.step] });
  }
  if (units.length) await openSession(units, { review: true, lessonId: refs[0].lesson });
}

let selected = null;
function drawMenu() {
  stopAudio(); session?.current?.cleanup?.(); session = null;
  const sel = selected ?? S.last ?? 1;
  const entry = INDEX.find((l) => l.n === sel) || INDEX[0];
  const resumable = S.pos && S.pos.lesson === entry.id;
  const mistakes = mistakeUnits().length;
  const grid = INDEX.map((l) => h('button', { class: 'num' + (l.n === entry.n ? ' sel' : '') + (S.done[l.id] ? ' done' : ''), type: 'button', disabled: !l.available, 'aria-label': `Session ${l.n}${l.available ? '' : ' (not available)'}`, onclick: () => { selected = l.n; drawMenu(); } }, pad2(l.n)));
  const body = h('div', { class: 'menu-body' },
    h('div', { class: 'big-num' }, pad2(entry.n)),
    h('div', { class: 'menu-title' }, en(entry.title)),
    h('ul', { class: 'notes', dir: 'ltr' }, entry.notes.map((n) => h('li', null, n))),
    entry.available ? null : h('p', { class: 'avail-note' }, 'This session is not available: its exercise files are missing from the installed program.'),
    h('div', { class: 'menu-actions' },
      entry.available ? h('button', { class: 'btn-red', type: 'button', onclick: () => startLesson(entry.id, false) }, resumable ? 'Start over' : 'Start') : null,
      entry.available && resumable ? h('button', { class: 'btn-red', type: 'button', onclick: () => startLesson(entry.id, true) }, 'Continue') : null),
    h('div', { class: 'intro-label' }, 'Introduction'), h('div', { class: 'numgrid' }, grid),
    mistakes ? h('button', { class: 'linkbtn', type: 'button', onclick: () => startReview() }, `Review mistakes (${mistakes})`) : null,
    memoryOnly ? h('p', { class: 'avail-note' }, 'Your browser is blocking storage — progress will not be saved.') : null);
  app.replaceChildren(h('div', { class: 'menu' }, h('div', { class: 'band' }, h('span', { class: 'brand' }, 'German 2')), body, h('div', { class: 'band bottom' })));
}

/* ---------------- boot ---------------- */
async function route() {
  try {
    if (!INDEX.length) await init();
    const m = /^#\/s\/(\d{4})$/.exec(location.hash);
    if (m) return startLesson(m[1], true);
    drawMenu();
  } catch (e) {
    console.error(e);
    app.replaceChildren(h('div', { class: 'menu-body' }, h('p', { class: 'msg' }, 'Could not load the lessons. Check the connection and try again.'), h('button', { class: 'btn-red', type: 'button', onclick: () => location.reload() }, 'Retry')));
  }
}
window.addEventListener('hashchange', route);
route();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
