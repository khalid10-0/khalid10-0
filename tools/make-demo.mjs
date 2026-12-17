// Builds ./dist-demo : the app (code + design) with a tiny PLACEHOLDER session. It contains NO Fluenz course content
// (no audio, images, videos, texts, lesson titles or photos from the program) and needs nothing from the installed program,
// so it is safe to build in GitHub Actions and publish. The placeholder texts are generic words written for this demo only.
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'dist-demo';
const put = (rel, data) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
const copy = (rel) => put(rel, fs.readFileSync(path.join('public', rel)));

for (const f of ['app.js', 'style.css', 'sw.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png']) copy(f);
put('index.html', fs.readFileSync('public/index.html', 'utf8').replace('<title>German 2</title>', '<title>German 2 (demo)</title>'));
put('.nojekyll', '');

// Screen colours only (plain colour numbers; no images)
put('data/theme.json', JSON.stringify({
  backgrounds: [],
  theme: {
    drillABox: '0x1E268F', drillAPlayButtonUp: '0x434CC6', drillANextButtonUp: '0x1E268F',
    drillBBoxLineDark: '0xF79E06', drillBBoxLineLigth: '0xFBB33A', drillBNextButtonUp: '0xF79E06',
    drillDBox: '0xF56923', drillDNextButtonUp: '0xF56923',
    drillEBox: '0xC93809', drillENextButtonUp: '0xC93809',
    drillKBox: '0x603408', drillKNextButtonUp: '0x603408',
  },
}));

const w = (en, de) => ({ en, de, audio: null });
const demo = {
  id: '0001', n: 1, title: 'Demo session', videos: [],
  notes: ['Placeholder content written for this demo only.', 'This is NOT Fluenz course material.'],
  drills: [
    { n: 1, type: 'X', title: 'Conversation', audio: null, hasColors: '0', speakers: { Anna: null, Ben: null }, lines: [
      { speaker: 'Anna', img: null, audio: null, de: 'Guten Tag!', en: 'Hello!' },
      { speaker: 'Ben', img: null, audio: null, de: 'Wie geht es Ihnen?', en: 'How are you?' },
      { speaker: 'Anna', img: null, audio: null, de: 'Gut, danke.', en: 'Fine, thank you.' },
      { speaker: 'Ben', img: null, audio: null, de: 'Auf Wiedersehen!', en: 'Goodbye!' } ] },
    { n: 2, type: 'A', title: 'Repeat the word', sets: [[w('Hello', 'Hallo'), w('Thank you', 'Danke'), w('Please', 'Bitte'), w('Yes', 'Ja'), w('No', 'Nein')]] },
    { n: 3, type: 'B', title: 'Match the words', sets: [[
      { de: 'Guten Morgen', en: 'Good morning' }, { de: 'Guten Abend', en: 'Good evening' }, { de: 'Gute Nacht', en: 'Good night' },
      { de: 'Auf Wiedersehen', en: 'Goodbye' }, { de: 'Bis bald', en: 'See you soon' }]] },
    { n: 4, type: 'D', title: 'Type the Word you see', sets: [[w('The house', 'Das Haus'), w('The water', 'Das Wasser'), w('The book', 'Das Buch')]] },
    { n: 5, type: 'E', title: 'Type the phrase you see', sets: [[w('I like coffee.', 'Ich mag Kaffee.'), w('Where is the station?', 'Wo ist der Bahnhof?')]] },
    { n: 6, type: 'K', title: 'Multiple Choice', questions: [
      { text: 'Ich ... Wasser.', answer: 'trinke', choices: [{ n: 2, text: 'esse' }, { n: 3, text: 'gehe' }] },
      { text: 'Das ist ... Buch.', answer: 'ein', choices: [{ n: 2, text: 'eine' }, { n: 3, text: 'einen' }] } ] },
    { n: 7, type: 'M', title: 'Match the phrases', sets: [[
      { de: 'Ich heiße Anna.', en: 'My name is Anna.' }, { de: 'Ich komme aus Berlin.', en: 'I come from Berlin.' }, { de: 'Ich spreche Deutsch.', en: 'I speak German.' }]] },
  ],
};
put('data/lesson0001.json', JSON.stringify(demo));
put('data/index.json', JSON.stringify(Array.from({ length: 30 }, (_, i) => i === 0
  ? { id: '0001', n: 1, title: demo.title, notes: demo.notes, available: true }
  : { id: String(i + 1).padStart(2, '0') + '01', n: i + 1, title: `Session ${i + 1}`, notes: [], available: false,
      reason: 'This public demo contains no Fluenz course content.' })));
console.log('demo built in', OUT, '| files:', fs.readdirSync(OUT, { recursive: true }).length);
