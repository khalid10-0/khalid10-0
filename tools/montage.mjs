// Builds one contact-sheet PNG from image files: node tools/montage.mjs out.png in1 in2 ...
import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core';
const [out, ...ins] = process.argv.slice(2);
const url = (p) => 'file:///' + path.resolve(p).split(path.sep).join('/');
const html = `<body style="margin:0;background:#333;color:#fff;font:12px sans-serif;display:grid;grid-template-columns:repeat(${process.env.COLS||4},${process.env.TW||330}px);gap:6px;padding:6px">${ins.map((f) => `<figure style="margin:0"><img src="${url(f)}" style="width:${process.env.TW||330}px;height:${process.env.TH||200}px;object-fit:contain;background:#000;display:block"><figcaption>${path.basename(f)}</figcaption></figure>`).join('')}</body>`;
const hp = path.resolve(out) + '.html'; fs.writeFileSync(hp, html);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 600 }); await p.goto(url(hp)); await new Promise((r) => setTimeout(r, 600));
await p.screenshot({ path: out, fullPage: true }); await b.close();
