/* Checks every lesson, rule diagram and puzzle against the rules engine.
   Add --stockfish to also confirm the taught moves are sound (needs npm install). */
const fs = require('fs'), path = require('path'), E = require('./engine.js');
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/content', f)));
const L = read('lessons.json'), P = read('puzzles.json'), R = read('rules.json');
const errs = [], warn = [], fenOf = f => f === 'start' ? E.START : f, sq = /^[a-h][1-8]$/, ids = new Set();
const sound = []; // positions to check with Stockfish
function line(id, fen, moves, engineToo = true) {
  let p = E.parse(fen);
  moves.forEach((alt, i) => {
    const a = [].concat(alt);
    for (const s of a) {
      const m = E.find(p, s); if (m == null) return errs.push(`${id}: ${s} 不合法 @ ${E.fen(p)}`);
      if (E.san(p, m) !== s) errs.push(`${id}: ${s} 應寫成 ${E.san(p, m)}`);
      if (engineToo && i % 2 === 0) sound.push([id, E.fen(p), s]);
    }
    const m = E.find(p, a[0]); if (m != null) p = E.after(p, m);
  });
}
function starDist(fen, stars) { // BFS, landing on every star
  const p = E.parse(fen), s0 = p.b.findIndex(v => v), full = (1 << stars.length) - 1, bit = s => { const i = stars.indexOf(E.name(s)); return i < 0 ? 0 : 1 << i; };
  let q = [[s0, 0]], seen = new Set([s0 + ',0']), d = 0;
  while (q.length) { const n = []; for (const [s, k] of q) { if (k === full) return d; const z = { ...p, b: new Array(64).fill(0), k: [-1, 0, p.b[s0] === 6 ? s : -1] }; z.b[s] = p.b[s0]; for (const m of E.legal(z)) { const t = E.to(m), nk = k | bit(t), h = t + ',' + nk; if (!seen.has(h)) { seen.add(h); n.push([t, nk]); } } } q = n; d++; }
  return Infinity;
}
for (const l of L) {
  if (ids.has(l.id)) errs.push('重複 id ' + l.id); ids.add(l.id);
  l.steps.forEach((s, i) => {
    const id = `${l.id}#${i + 1}`, f = fenOf(s.fen), k = s.task;
    try { E.parse(f); } catch (e) { errs.push(id + ' ' + e.message); return; }
    for (const x of s.marks || []) if (!sq.test(x)) errs.push(id + ' mark ' + x);
    for (const x of s.arrows || []) if (!/^([a-h][1-8]){2}$/.test(x)) errs.push(id + ' arrow ' + x);
    if (!k) return;
    if (k.k === 'line') { if (E.validate(f)) errs.push(id + ' ' + E.validate(f)); line(id, f, k.line); if (k.say && k.say.length !== Math.ceil(k.line.length / 2)) errs.push(id + ' say 數量不符'); }
    else if (k.k === 'stars') { const d = starDist(f, k.sq); if (d !== k.max) errs.push(`${id}: 最少 ${d} 步，寫 ${k.max}`); }
    else if (k.k === 'quiz') { if (!k.opts[k.a] || !k.why) errs.push(id + ' quiz 不完整'); }
    else if (k.k === 'play') { if (E.validate(f)) errs.push(id + ' ' + E.validate(f)); }
    else if (k.k === 'tap') { if (!k.sq.every(x => sq.test(x))) errs.push(id + ' tap'); }
    else errs.push(id + ' 未知 task ' + k.k);
  });
}
// English text must mirror the Chinese lessons and rules one to one.
const LE = read('lessons.en.json'), RE = read('rules.en.json'), cjk = /[\u3400-\u9fff]/;
for (const l of L) {
  const e = LE[l.id]; if (!e || !e.title || e.steps.length !== l.steps.length) { errs.push(l.id + ' 英文版缺少或步驟數不符'); continue; }
  l.steps.forEach((s, i) => { const x = e.steps[i], k = s.task || {}, id = `${l.id}#${i + 1} (en)`; if (!x.t) errs.push(id + ' 缺課文'); for (const f of ['hint', 'why']) if (!!k[f] !== !!x[f]) errs.push(`${id} ${f}`); for (const f of ['opts', 'say']) if ((k[f] || []).length !== (x[f] || []).length) errs.push(`${id} ${f} 數量不符`); });
}
for (const id in LE) if (!L.some(l => l.id === id)) errs.push(id + ' 只有英文版');
if (RE.length !== R.length) errs.push('rules.en.json 條目數不符'); R.forEach((r, i) => { if (!RE[i] || RE[i].b.length !== r.b.length && r.t !== '術語表') errs.push('rules.en ' + r.t); });
if (cjk.test(JSON.stringify(LE) + JSON.stringify(RE))) errs.push('英文內容混入中文');
for (const r of R) if (r.fen) E.parse(fenOf(r.fen));
for (const p of P) { if (ids.has(p.id)) errs.push('重複 id ' + p.id); ids.add(p.id); if (E.validate(p.fen)) errs.push(p.id + ' ' + E.validate(p.fen)); if (p.line.length % 2 === 0) errs.push(p.id + ' 必須以解題者的走法結尾'); line(p.id, p.fen, p.line); if (/^m\d/.test(p.theme) && !p.line.at(-1).endsWith('#')) errs.push(p.id + ' 沒有將死'); }
(async () => {
  if (process.argv.includes('--stockfish')) {
    const sf = require('./stockfish.cjs')(); await sf.ready();
    for (const [id, f, s] of sound) {
      const p = E.parse(f), [b] = await sf.go(f, 16, 1), a = E.after(p, E.find(p, s)), st = E.status(a);
      const v = st.over ? (st.winner ? 1e5 : 0) : -(await sf.go(E.fen(a), 16, 1))[0].cp;
      if (Math.min(b.cp, 1500) - Math.min(v, 1500) > 60) warn.push(`${id}: ${s} = ${v}，最佳 ${E.san(p, E.find(p, b.pv[0]))} = ${b.cp}`);
    }
    sf.close();
  }
  const c = a => ['beginner', 'intermediate', 'advanced'].map(l => a.filter(x => x.level === l).length).join('/');
  console.log(`課程 ${c(L)}，題目 ${c(P)}，規則 ${R.length}`); warn.forEach(w => console.log('WARN', w)); errs.forEach(e => console.log('ERR ', e));
  console.log(errs.length ? '有錯誤' : '內容驗證通過'); process.exit(errs.length ? 1 : 0);
})();
