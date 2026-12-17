// Checks every converted video: it decodes without errors and its duration matches the original FLV (within 1.5 s).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';

const SRC = 'C:/Program Files (x86)/Fluenz/Fluenz German 2';
const dur = (f) => { const s = spawnSync(ffmpeg, ['-hide_banner', '-i', f], { encoding: 'utf8' }).stderr || ''; const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(s); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0; };
const rows = []; let bad = 0, total = 0;
for (const l of JSON.parse(fs.readFileSync('public/data/index.json', 'utf8')).filter((x) => x.available)) {
  const lesson = JSON.parse(fs.readFileSync(`public/data/lesson${l.id}.json`, 'utf8'));
  for (const v of lesson.videos.filter((x) => x.exists)) {
    total++;
    const out = path.join('public', v.file);
    const problems = [];
    if (!fs.existsSync(out)) problems.push('missing');
    else {
      const r = spawnSync(ffmpeg, ['-v', 'error', '-i', out, '-f', 'null', '-'], { encoding: 'utf8' });
      if (r.status !== 0 || (r.stderr || '').trim()) problems.push('decode: ' + (r.stderr || '').trim().split('\n')[0]);
      const a = dur(path.join(SRC, v.src)), b = dur(out);
      if (Math.abs(a - b) > 1.5) problems.push(`duration source ${a.toFixed(1)}s vs mp4 ${b.toFixed(1)}s`);
      rows.push(`${l.id} ${v.type}: ${b.toFixed(1)}s ${(fs.statSync(out).size / 1048576).toFixed(1)}MB`);
    }
    if (problems.length) { bad++; rows.push(`  PROBLEM ${l.id} ${v.type}: ${problems.join('; ')}`); }
  }
}
fs.writeFileSync('reports/video-check.txt', `videos checked: ${total}\nproblems: ${bad}\n${rows.join('\n')}\n`);
console.log(`videos checked: ${total}, problems: ${bad}`);
rows.filter((r) => r.includes('PROBLEM')).slice(0, 10).forEach((r) => console.log(r));
