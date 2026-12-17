// Independent conformance check: re-reads the ORIGINAL xml with a regex tokenizer (not the build parser)
// and compares, per lesson: drill list/order/types, item count & order, every text, every audio/image/video link.
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'C:/Program Files (x86)/Fluenz/Fluenz German 2';
const PUB = path.resolve('public');
const index = JSON.parse(fs.readFileSync(path.join(PUB, 'data/index.json'), 'utf8'));
const missingAll = JSON.parse(fs.readFileSync('reports/missing.json', 'utf8'));

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
const isPath = (s) => /^(\.\.\/)*(\d{2}\/)?[\w-]+(\/[\w-]+)*\.(dat|wav)$/i.test(s.trim());
const baseNoExt = (p) => p.replace(/^.*[\\/]/, '').replace(/\.(dat|wav|mp3|jpg|mp4)$/i, '');
const itemTag = { A: 'word', B: 'word', D: 'word', E: 'word', F: 'word', G: 'word', N: 'word', C: 'set', H: 'line', L: 'line', M: 'phrase', K: 'question', X: 'line' };

function xmlItems(xml, tag, missing) {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'g');
  const out = [];
  for (const m of xml.matchAll(re)) {
    const parts = [];
    for (const t of m[1].matchAll(/>([^<]+)</g)) {
      const s = decode(t[1]).trim(); if (!s) continue;
      if (isPath(s)) { if (!missing.has(s.replace(/^(\.\.\/)+/, ''))) parts.push('M:' + baseNoExt(s)); } else parts.push(s);
    }
    out.push(parts.sort().join(' | '));
  }
  return out;
}
function jsonStrings(v, acc = []) {
  if (v == null) return acc;
  if (typeof v === 'string') { if (v) acc.push(v.startsWith('media/') ? 'M:' + baseNoExt(v) : v); }
  else if (Array.isArray(v)) v.forEach((x) => jsonStrings(x, acc));
  else if (typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'n') continue; jsonStrings(x, acc); }
  return acc;
}
function jsonItems(d) {
  if (d.type === 'C') return d.items;
  if (d.type === 'K') return d.questions;
  if (d.lines) return d.lines;
  return d.sets.flat();
}

const misplaced = JSON.parse(fs.readFileSync('reports/misplaced-files.json', 'utf8'));
const real = (rel) => (fs.existsSync(path.join(SRC, rel)) ? rel : misplaced[rel] || rel);
const report = [], summary = [];
let allOk = true;
for (const l of index) {
  const res = { id: l.id, n: l.n, title: l.title, ok: true, problems: [], stats: {} };
  report.push(res);
  if (!l.available) { res.ok = false; res.status = 'NOT AVAILABLE'; res.problems.push(l.reason); continue; }
  const lesson = JSON.parse(fs.readFileSync(path.join(PUB, `data/lesson${l.id}.json`), 'utf8'));
  const missing = new Set(missingAll[l.id]?.missing || []);
  const idxXml = fs.readFileSync(path.join(SRC, real(`09/09_${l.id}/09_${l.id}_99.dat`)), 'utf8');
  // drill list / order / types / descriptions
  const xmlDrills = [...idxXml.matchAll(/<drill\s+drill_number="(\d+)"\s+drill_type="([A-Z0-9]+)"\s+drill_description="([^"]*)">([^<]*)</g)]
    .map((m) => ({ n: +m[1], type: m[2], title: decode(m[3]), file: m[4].trim().replace(/^(\.\.\/)+/, '') }));
  const got = lesson.drills.map((d) => `${d.n}${d.type}:${d.title}`).join(',');
  const want = xmlDrills.map((d) => `${d.n}${d.type}:${d.title}`).join(',');
  if (got !== want) res.problems.push(`drill list/order mismatch\n  want ${want}\n  got  ${got}`);
  res.stats.drills = xmlDrills.length;
  // videos
  const xmlVideos = [...idxXml.matchAll(/<video\s+video_type\s*=\s*"(\w+)">([^<]*)</g)].map((m) => `${m[1]}:${m[2].trim()}`);
  const gotVideos = lesson.videos.map((v) => `${v.type}:${v.src}`);
  if (xmlVideos.join() !== gotVideos.join()) res.problems.push('video list mismatch');
  for (const v of lesson.videos) {
    if (v.exists && !fs.existsSync(path.join(PUB, v.file))) res.problems.push(`video not converted yet: ${v.file}`);
    if (!v.exists) res.stats.videosMissingInSource = (res.stats.videosMissingInSource || 0) + 1;
  }
  // per drill content
  let items = 0;
  for (const xd of xmlDrills) {
    const d = lesson.drills.find((x) => x.n === xd.n);
    if (!d) continue;
    const xml = fs.readFileSync(path.join(SRC, real(xd.file)), 'utf8');
    const a = xmlItems(xml, itemTag[xd.type], missing);
    const b = jsonItems(d).map((it) => jsonStrings(it).sort().join(' | '));
    items += a.length;
    if (a.length !== b.length) { res.problems.push(`drill ${xd.n}${xd.type}: item count xml=${a.length} app=${b.length}`); continue; }
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { res.problems.push(`drill ${xd.n}${xd.type} item ${i + 1}: content differs\n  xml: ${a[i]}\n  app: ${b[i]}`); break; }
    if (xd.type === 'X') {
      const speakersXml = [...xml.matchAll(/<image_speaker speaker="([^"]*)">/g)].map((m) => m[1]);
      if (speakersXml.join() !== Object.keys(d.speakers).join()) res.problems.push(`drill ${xd.n}X: speakers differ`);
    }
  }
  res.stats.items = items;
  // every referenced media file exists in the published folder
  let media = 0;
  for (const s of jsonStrings(lesson)) if (s.startsWith('M:')) media++;
  const refs = JSON.stringify(lesson).match(/media\/[^"]+/g) || [];
  for (const r of new Set(refs)) { media++; if (!fs.existsSync(path.join(PUB, r)) && !r.endsWith('.mp4')) res.problems.push(`missing file ${r}`); }
  res.stats.mediaRefs = new Set(refs).size;
  res.stats.missingInSource = missing.size;
  res.ok = res.problems.filter((p) => !p.startsWith('video not converted')).length === 0;
  if (!res.ok) allOk = false;
}

const lines = ['# Conformance report — web app vs. original Fluenz German 2 files', '',
  `Generated: ${new Date().toISOString()}`, '',
  'Each lesson is compared against the original XML (read with an independent parser): drill list/order/types/instructions, number and order of items, every text string, every audio/image/video link.', '',
  '| Lesson | Title | Status | Drills | Items | Media links | Refs missing in original install |', '|---|---|---|---|---|---|---|'];
for (const r of report) lines.push(`| ${String(r.n).padStart(2, '0')} | ${r.title} | ${r.status || (r.ok ? 'MATCH' : 'MISMATCH')} | ${r.stats.drills ?? '-'} | ${r.stats.items ?? '-'} | ${r.stats.mediaRefs ?? '-'} | ${r.stats.missingInSource ?? '-'} |`);
lines.push('', '## Details');
for (const r of report) if (r.problems.length) { lines.push(`### Lesson ${r.n} — ${r.title}`); for (const p of r.problems) lines.push('- ' + p.replace(/\n/g, '\n  ')); }
fs.writeFileSync('reports/conformance.md', lines.join('\n'));
const bad = report.filter((r) => !r.ok && !r.status);
console.log(`checked ${report.length} lessons: ${report.filter((r) => r.ok).length} match, ${bad.length} mismatch, ${report.filter((r) => r.status).length} not available`);
for (const r of bad.slice(0, 8)) console.log('Lesson', r.n, r.problems.slice(0, 3).join('\n'));
process.exit(bad.length ? 1 : 0);
