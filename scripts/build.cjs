// Combines assets + scripts into one self-contained index.html. Run: node scripts/build.cjs
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const pieces = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'].map((n, i) => {
  const inner = rd(`assets/pieces/${n}.svg`).replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '');
  return `<symbol id="p${i + 1}" viewBox="0 0 45 45">${inner.replaceAll('#fffdfb', 'var(--f)').replaceAll('#2a1526', 'var(--s)')}</symbol>`;
}).join('');
const J = f => JSON.parse(rd('assets/content/' + f));
const content = JSON.stringify({ lessons: J('lessons.json'), puzzles: J('puzzles.json'), rules: J('rules.json'), lessonsEn: J('lessons.en.json'), rulesEn: J('rules.en.json') }).replaceAll('<', '\\u003c');
const parts = { '/*{{styles}}*/': rd('assets/styles.css'), '<!--{{pieces}}-->': pieces, '/*{{content}}*/': content, '/*{{engine}}*/': rd('scripts/engine.js'), '/*{{app}}*/': rd('scripts/app.js') };
let html = rd('assets/template.html');
for (const [k, v] of Object.entries(parts)) { if (!html.includes(k)) throw Error('template 缺少 ' + k); html = html.replace(k, () => v); }
fs.writeFileSync(path.join(root, 'index.html'), html); console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
