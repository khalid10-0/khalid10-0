// Read-only survey of all lessons: drill types, descriptions, media counts.
import fs from 'node:fs';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
const SRC = 'C:/Program Files (x86)/Fluenz/Fluenz German 2';
const p = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', parseTagValue: false, isArray: (n) => ['drill', 'session'].includes(n) });
const box = p.parse(fs.readFileSync(`${SRC}/09/09_99.dat`, 'utf8'));
const sessions = [].concat(box.box.session);
console.log('sessions in 09_99:', sessions.length, 'lang', box.box['@_box_language']);
const typeSet = {}, rows = [];
const names = fs.readdirSync(SRC + '/72'), n33 = fs.readdirSync(SRC + '/33'), n11 = fs.readdirSync(SRC + '/11'), n99 = fs.readdirSync(SRC + '/99');
for (const s of sessions) {
  const id = s['@_session_number'];
  const fp = `${SRC}/${String(s['#text']).trim()}`; if (!fs.existsSync(fp)) { rows.push(id + ' MISSING FILE ' + fp.replace(SRC,'')); continue; }
  const x = p.parse(fs.readFileSync(fp, 'utf8')).session[0];
  const vids = [].concat(x.video || []).map((v) => `${v['@_video_type']}:${path.basename(String(v['#text']))}`);
  const drills = [].concat(x.drill || []).map((d) => `${d['@_drill_number']}${d['@_drill_type']}`);
  for (const d of [].concat(x.drill || [])) (typeSet[d['@_drill_type']] ??= new Set()).add(d['@_drill_description']);
  const f = (arr) => arr.filter((n) => n.includes('_' + id + '_')).length;
  rows.push(`${id} drills=${drills.join(',')} vids=${vids.length}(${[...new Set(vids.map(v=>v.split(':')[1].split('_')[2]))].join('/')}) 72=${f(names)} 33=${f(n33)} 11=${f(n11)} 99=${f(n99)}`);
}
console.log(rows.join('\n'));
console.log('\nTYPES:'); for (const [t, d] of Object.entries(typeSet)) console.log(t, [...d].join(' | '));
console.log('\n11_0000 files:', n11.filter((n) => n.startsWith('11_0000')).join(' '));
console.log('07 files sample:', fs.readdirSync(SRC + '/07').slice(0, 60).join(' '));
