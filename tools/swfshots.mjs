// Renders the original UI Flash files (copied to scratchpad) with the Ruffle emulator and screenshots them. Read-only study tool.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(process.argv[2]);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.swf': 'application/x-shockwave-flash', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8123);
fs.writeFileSync(path.join(ROOT, 'index.html'), `<body style="margin:0;background:#777"><script src="node_modules/@ruffle-rs/ruffle/ruffle.js"></script><script>
const f=new URLSearchParams(location.search).get('f');const p=window.RufflePlayer.newest().createPlayer();p.style.cssText='width:960px;height:720px;display:block';document.body.append(p);p.load({url:'swf/'+f+'.swf',backgroundColor:'#777777',autoplay:'on',unmuteOverlay:'hidden',splashScreen:false,letterbox:'on'});</script>`);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--no-sandbox'] });
fs.mkdirSync(path.join(ROOT, 'shots'), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'swf')).map((n) => n.replace('.swf', ''))) {
  const p = await b.newPage(); await p.setViewport({ width: 960, height: 720 });
  await p.goto(`http://localhost:8123/index.html?f=${f}`).catch(() => {});
  await new Promise((r) => setTimeout(r, 1800));
  await p.screenshot({ path: path.join(ROOT, 'shots', f + '.png') }); await p.close();
}
await b.close(); srv.close(); console.log('done', fs.readdirSync(path.join(ROOT, 'shots')).length);
