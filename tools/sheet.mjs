import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core';
const dir = path.resolve(process.argv[2]), per = 20;
const url = (p) => 'file:///' + p.split(path.sep).join('/');
const files = fs.readdirSync(path.join(dir, 'shots')).filter((f) => f.endsWith('.png')).sort();
const b = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
for (let i = 0; i * per < files.length; i++) {
  const part = files.slice(i * per, (i + 1) * per);
  const figs = part.map((f) => `<figure style="margin:0"><img src="${url(path.join(dir, 'shots', f))}" width="280" style="display:block"><figcaption>${f}</figcaption></figure>`).join('');
  const html = `<body style="margin:0;background:#222;color:#fff;font:12px sans-serif;display:grid;grid-template-columns:repeat(5,280px);gap:6px;padding:6px">${figs}</body>`;
  const hp = path.join(dir, `sheet${i}.html`); fs.writeFileSync(hp, html);
  const p = await b.newPage(); await p.setViewport({ width: 1430, height: 1000 });
  await p.goto(url(hp)); await new Promise((r) => setTimeout(r, 500));
  await p.screenshot({ path: path.join(dir, `sheet${i}.png`), fullPage: true }); await p.close();
}
await b.close(); console.log('sheets', Math.ceil(files.length / per));
