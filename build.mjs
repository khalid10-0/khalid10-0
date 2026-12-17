// Read-only extraction of ALL lessons from the installed Fluenz German 2 folder.
// Originals are never modified: files are only read and COPIED into ./public/media. Nothing is invented:
// every string comes from the original XML, and anything missing is recorded in ./reports/missing.json.
import fs from 'node:fs';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { spawnSync } from 'node:child_process';
import ffmpeg from 'ffmpeg-static';

// The original conversation speaker pictures are full black canvases with the person in a corner (they are layered over the
// background photo in the desktop program). For a small phone avatar we only CROP to the non-black area (no content change).
function avatar(publicPath) {
  if (!publicPath) return null;
  const full = path.resolve('public', publicPath), out = full.replace(/\.(jpg|png)$/, '_avatar.png');
  const outRel = publicPath.replace(/\.(jpg|png)$/, '_avatar.png');
  if (fs.existsSync(out)) return outRel;
  const info = spawnSync(ffmpeg, ['-hide_banner', '-i', full], { encoding: 'utf8' });
  const dim = /Video:.*?, (\d{2,5})x(\d{2,5})/.exec(info.stderr || '');
  if (!dim) return publicPath;
  const W = +dim[1], H = +dim[2];
  const raw = spawnSync(ffmpeg, ['-v', 'error', '-i', full, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: W * H * 5 }).stdout;
  if (!raw || raw.length < W * H * 4) return publicPath;
  const rows = new Array(H).fill(0), cols = new Array(W).fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (raw[(y * W + x) * 4 + 3] > 40) { rows[y]++; cols[x]++; }
  const first = (a) => a.findIndex((n) => n >= 3), last = (a) => a.length - 1 - [...a].reverse().findIndex((n) => n >= 3);
  const x0 = Math.max(0, first(cols) - 4), x1 = Math.min(W - 1, last(cols) + 4), y0 = Math.max(0, first(rows) - 4), y1 = Math.min(H - 1, last(rows) + 4);
  if (x1 <= x0 || y1 <= y0) return publicPath;
  const c = spawnSync(ffmpeg, ['-y', '-v', 'error', '-i', full, '-vf', `crop=${x1 - x0 + 1}:${y1 - y0 + 1}:${x0}:${y0}`, '-q:v', '2', out]);
  return c.status === 0 ? outRel : publicPath;
}

const SRC = 'C:/Program Files (x86)/Fluenz/Fluenz German 2';
const OUT = path.resolve('public');
const ONLY = process.argv[2] || null;
fs.mkdirSync(path.join(OUT, 'data'), { recursive: true });
fs.mkdirSync('reports', { recursive: true });

const arrays = new Set(['set', 'word', 'line', 'choice', 'phrase', 'image_speaker', 'info', 'session', 'question', 'drill', 'video']);
const parser = new XMLParser({
  ignoreAttributes: false, attributeNamePrefix: '@_', parseTagValue: false, parseAttributeValue: false,
  trimValues: true, isArray: (name) => arrays.has(name),
});
const readXml = (rel) => parser.parse(fs.readFileSync(path.join(SRC, rel), 'utf8'));
const txt = (v) => (v == null ? '' : typeof v === 'object' ? String(v['#text'] ?? '') : String(v)).trim();
const norm = (p) => String(p).trim().replace(/^(\.\.\/)+/, '');

// The original installer put the lesson-20 exercise files into 09/09_0201/ (09/09_2001/ is empty). Find files that live in a
// folder that does not match their lesson number and map the expected path to where they really are (read-only).
const misplaced = {};
for (const dir of fs.readdirSync(path.join(SRC, '09'))) {
  const p = path.join(SRC, '09', dir);
  if (!fs.statSync(p).isDirectory()) continue;
  for (const f of fs.readdirSync(p)) { const m = /^09_(\d{4})_/.exec(f); if (m && dir !== `09_${m[1]}`) misplaced[`09/09_${m[1]}/${f}`] = `09/${dir}/${f}`; }
}
const resolveRel = (rel) => (fs.existsSync(path.join(SRC, rel)) ? rel : misplaced[rel] || rel);
fs.writeFileSync('reports/misplaced-files.json', JSON.stringify(misplaced, null, 2));
const synopsis = readXml('sinopsis.xml').sessions.session;
const box = readXml('09/09_99.dat').box.session;
const missingAll = {};
const indexOut = [];

for (const s of box) {
  const id = s['@_session_number'];
  const n = Number(id.slice(0, 2));
  if (ONLY && id !== ONLY) continue;
  const info = (synopsis[n - 1]?.info || []).map(txt);
  const entry = { id, n, title: info[0] || '', notes: info.slice(1), available: false };
  indexOut.push(entry);
  const missing = [];
  const MEDIA = path.join(OUT, 'media', id);
  const copied = new Set();
  const media = (ref, kind) => {
    if (!ref) return null;
    const rel = norm(ref), base = path.basename(rel);
    const from = path.join(SRC, rel);
    if (!fs.existsSync(from)) { missing.push(rel); return null; }
    let ext = kind === 'audio' ? (base.endsWith('.wav') ? '.wav' : '.mp3') : '.jpg';
    if (kind === 'img') { const b = Buffer.alloc(4); const fd = fs.openSync(from, 'r'); fs.readSync(fd, b, 0, 4, 0); fs.closeSync(fd); if (b[0] === 0x89 && b[1] === 0x50) ext = '.png'; }
    const name = base.replace(/\.(dat|wav)$/i, '') + ext;
    const to = path.join(MEDIA, kind, name);
    if (!copied.has(to)) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); copied.add(to); }
    return `media/${id}/${kind}/${name}`;
  };

  const idxRel = resolveRel(norm(s['#text']));
  if (!fs.existsSync(path.join(SRC, idxRel))) {
    entry.reason = `Lesson files missing in the installed program folder (${idxRel} and the 09/09_${id} exercise files do not exist).`;
    missingAll[id] = { lessonFiles: idxRel, note: entry.reason };
    continue;
  }
  const idx = readXml(idxRel).session[0];

  const pairWords = (d) => d.set.map((st) => st.word.map((w) => {
    const [first, ...rest] = [].concat(w.word_match).map(txt).filter(Boolean);
    const o = { en: txt(w.text ?? w.word_text), de: first || '', audio: media(w.word_audio, 'audio') };
    if (rest.length) o.alts = rest;
    return o;
  }));
  const parsers = {
    X(d) {
      return {
        audio: media(d.conversation_audio, 'audio'), hasColors: txt(d.has_colors),
        speakers: Object.fromEntries((d.image_speaker || []).map((sp) => [sp['@_speaker'], avatar(media(sp['#text'], 'img'))])),
        lines: d.line.map((l) => ({
          speaker: txt(l.line_speaker), img: media(l.line_image, 'img'), audio: media(l.line_audio, 'audio'),
          de: txt(l.line_text), en: txt(l.line_glossary),
        })),
      };
    },
    A: (d) => ({ sets: pairWords(d) }),
    B: (d) => ({ sets: d.set.map((st) => st.word.map((w) => ({ de: txt(w.word_text), en: txt(w.word_match) }))) }),
    C: (d) => ({
      items: d.set.map((st) => ({
        word: txt([].concat(st.word)[0]), answer: media(st.answer_image, 'img'),
        choices: (st.choice || []).map((c) => media(txt(c), 'img')),
      })),
    }),
    D: (d) => ({ sets: pairWords(d) }),
    E: (d) => ({ sets: pairWords(d) }),
    F: (d) => ({ sets: pairWords(d) }),
    G: (d) => ({ sets: pairWords(d) }),
    H: (d) => ({
      speakers: Object.fromEntries((d.image_speaker || []).map((sp) => [sp['@_speaker'], media(sp['#text'], 'img')])),
      lines: d.lines.line.map((l) => ({
        speaker: txt(l.line_speaker), audio: media(l.line_audio, 'audio'), audio2: media(l.line_audio_2, 'audio'), de: txt(l.line_text),
      })),
    }),
    K: (d) => ({
      questions: d.question.map((q) => ({
        text: txt(q.question_text), answer: txt(q.answer),
        choices: (q.choice || []).map((c) => ({ n: Number(c['@_choice_number']), text: txt(c) })),
      })),
    }),
    L: (d) => ({
      lines: d.lines.line.map((l) => ({
        audio: media(l.line_audio, 'audio'), de: txt([].concat(l.line_text)[0]),
        ...([].concat(l.line_text).length > 1 ? { alts: [].concat(l.line_text).slice(1).map(txt) } : {}),
      })),
    }),
    M: (d) => ({ sets: d.set.map((st) => st.phrase.map((p) => ({ de: txt(p.phrase_text), en: txt(p.phrase_glossary) }))) }),
    N: (d) => ({
      sets: d.set.map((st) => st.word.map((w) => ({
        de: txt(w.word_text), en: txt(w.word_glossary), audio: media(w.word_audio, 'audio'),
      }))),
    }),
  };

  const drills = [];
  for (const m of idx.drill) {
    const type = m['@_drill_type'];
    const file = resolveRel(norm(m['#text']));
    if (!fs.existsSync(path.join(SRC, file))) { missing.push(file); continue; }
    if (!parsers[type]) { missing.push(`${file} (no parser for type ${type})`); continue; }
    drills.push({ n: Number(m['@_drill_number']), type, title: m['@_drill_description'], ...parsers[type](readXml(file).drill[0]) });
  }
  const videos = (idx.video || []).map((v) => {
    const rel = norm(v['#text']);
    const exists = fs.existsSync(path.join(SRC, rel));
    if (!exists) missing.push(rel);
    return { type: v['@_video_type'], src: rel, exists, file: exists ? `media/${id}/video/${v['@_video_type']}.mp4` : null };
  });

  fs.writeFileSync(path.join(OUT, 'data', `lesson${id}.json`), JSON.stringify({ id, n, title: entry.title, notes: entry.notes, videos, drills }));
  entry.available = true;
  entry.drills = drills.map((d) => `${d.n}${d.type}`).join(' ');
  if (missing.length) missingAll[id] = { missing: [...new Set(missing)] };
  console.log(`${id} "${entry.title}" drills=${drills.length} media=${copied.size} missing=${[...new Set(missing)].length}`);
}

if (!ONLY) {
  // original per-drill background photos (33_0000_*) and the original screen colours (settings.ini)
  fs.mkdirSync(path.join(OUT, 'media', 'common'), { recursive: true });
  const bgs = [];
  for (const f of fs.readdirSync(path.join(SRC, '33')).filter((n) => n.startsWith('33_0000_'))) {
    const name = f.replace(/\.dat$/, '.jpg');
    fs.copyFileSync(path.join(SRC, '33', f), path.join(OUT, 'media', 'common', name)); bgs.push(name);
  }
  const theme = {};
  for (const line of fs.readFileSync(path.join(SRC, 'settings.ini'), 'utf8').split(/\r?\n/)) {
    const m = /^([A-Za-z0-9_]+)=(.*)$/.exec(line.trim()); if (m) theme[m[1]] = m[2];
  }
  fs.writeFileSync(path.join(OUT, 'data', 'theme.json'), JSON.stringify({ theme, backgrounds: bgs }));
  indexOut.sort((a, b) => a.n - b.n);
  fs.writeFileSync(path.join(OUT, 'data', 'index.json'), JSON.stringify(indexOut));
  fs.writeFileSync('reports/missing.json', JSON.stringify(missingAll, null, 2));
}
