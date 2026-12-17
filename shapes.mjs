import fs from 'node:fs';
const SRC = 'C:/Program Files (x86)/Fluenz/Fluenz German 2';
const shapes = {};
const walk = (xml) => { // tag-path set + attribute names, via regex tokenizer (read-only)
  const out = new Set(), stack = [];
  for (const m of xml.matchAll(/<(\/?)([A-Za-z_][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, close, name, attrs, self] = m;
    if (close) { stack.pop(); continue; }
    const an = [...attrs.matchAll(/([\w:-]+)\s*=/g)].map((a) => a[1]).sort().join(',');
    out.add([...stack, name].join('>') + (an ? `[${an}]` : ''));
    if (!self) stack.push(name);
  }
  return out;
};
for (const id of fs.readdirSync(SRC + '/09').filter((n) => /^09_\d{4}$/.test(n))) {
  for (const f of fs.readdirSync(`${SRC}/09/${id}`)) {
    const m = /^09_\d{4}_([A-Z0-9]+?)\d*\.dat$/.exec(f); if (!m || f.endsWith('_99.dat')) continue;
    const t = m[1]; const set = walk(fs.readFileSync(`${SRC}/09/${id}/${f}`, 'utf8'));
    const e = shapes[t] ??= { files: 0, paths: {} }; e.files++;
    for (const p of set) e.paths[p] = (e.paths[p] || 0) + 1;
  }
}
for (const [t, e] of Object.entries(shapes)) {
  console.log(`\n== ${t} (${e.files} files)`);
  for (const [p, n] of Object.entries(e.paths).sort()) console.log(`  ${String(n).padStart(2)}  ${p}`);
}
