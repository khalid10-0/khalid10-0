// Decodes EVERY audio file (mp3/wav) with ffmpeg and reports any that fail or are empty. Read-only on public/media.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';

const files = [];
for (const lesson of fs.readdirSync('public/media')) {
  const dir = path.join('public/media', lesson, 'audio');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) files.push(path.join(dir, f));
}
let bad = 0, total = 0, seconds = 0; const problems = [];
for (const f of files) {
  total++;
  const r = spawnSync(ffmpeg, ['-v', 'error', '-i', f, '-f', 'null', '-'], { encoding: 'utf8' });
  const info = spawnSync(ffmpeg, ['-hide_banner', '-i', f], { encoding: 'utf8' }).stderr;
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(info || '');
  const dur = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0;
  seconds += dur;
  if (r.status !== 0 || (r.stderr || '').trim() || dur < 0.2) { bad++; problems.push(`${f}: ${(r.stderr || '').trim().split('\n')[0] || 'duration ' + dur}`); }
}
fs.writeFileSync('reports/audio-check.txt', `audio files: ${total}\ntotal duration: ${(seconds / 60).toFixed(1)} min\nproblems: ${bad}\n${problems.join('\n')}\n`);
console.log(`audio files: ${total}, total ${(seconds / 60).toFixed(1)} min, problems: ${bad}`);
problems.slice(0, 10).forEach((p) => console.log(p));
