// Generates simple PNG app icons (no dependencies).
import fs from 'node:fs';
import zlib from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const t = Buffer.from(type), len = Buffer.alloc(4), c = Buffer.alloc(4); len.writeUInt32BE(data.length); c.writeUInt32BE(crc(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, c]); };

function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      let r = 47 + 40 * v, g = 91 + 30 * v, b = 234 - 30 * v;                 // blue gradient (full-bleed so it is maskable)
      const dx = u - 0.5, dy = v - 0.5, d = Math.hypot(dx, dy);
      if (d < 0.27 && d > 0.2) { r = g = b = 255; }                           // ring
      const bar = Math.abs(dx) < 0.045 && dy > -0.14 && dy < 0.14;           // stylised "I"/bar
      const dot = Math.hypot(dx + 0.12, dy) < 0.05 || Math.hypot(dx - 0.12, dy) < 0.05;
      if (bar || dot) { r = g = b = 255; }
      const i = y * (size * 4 + 1) + 1 + x * 4;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
fs.mkdirSync('public/icons', { recursive: true });
for (const s of [192, 512]) fs.writeFileSync(`public/icons/icon-${s}.png`, png(s));
console.log('icons written');
