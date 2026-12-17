// Re-encodes every lesson video (old VP6/FLV) to mobile-friendly H.264/AAC MP4. Originals are only read.
// Resumable: already-converted files are skipped. Usage: node video.mjs
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';

const SRC = 'C:/Program Files (x86)/Fluenz/Fluenz German 2';
const index = JSON.parse(fs.readFileSync('public/data/index.json', 'utf8')).filter((l) => l.available);
if (process.argv.includes('--reverse')) index.reverse(); // lets a second process work from the end in parallel
const log = [];
for (const l of index) {
  const lesson = JSON.parse(fs.readFileSync(`public/data/lesson${l.id}.json`, 'utf8'));
  for (const v of lesson.videos) {
    if (!v.exists) continue;
    const output = path.resolve('public', v.file);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    if (fs.existsSync(output) && fs.statSync(output).size > 100000) { continue; }
    const tmp = `${output}.${process.pid}.part.mp4`;
    console.log(new Date().toISOString(), 'encoding', l.id, v.type);
    const r = spawnSync(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'flv', '-i', path.join(SRC, v.src),
      '-map', '0:v:0', '-map', '0:a:0', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', tmp], { stdio: 'inherit' });
    if (r.status === 0) { fs.renameSync(tmp, output); const mb = Math.round(fs.statSync(output).size / 1048576); console.log('ok', l.id, v.type, mb + ' MB'); log.push({ id: l.id, type: v.type, mb }); }
    else { console.log('FAILED', l.id, v.type, r.status); log.push({ id: l.id, type: v.type, failed: true }); }
    fs.writeFileSync(`reports/video-progress-${process.pid}.json`, JSON.stringify(log));
  }
}
console.log('ALL VIDEOS DONE');
