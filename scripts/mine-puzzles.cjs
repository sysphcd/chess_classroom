/* Plays weak self-play games, keeps positions with exactly one clearly best move (checked by Stockfish),
   and writes them to assets/content/puzzles.json.
   Usage: node scripts/mine-puzzles.cjs [perLevel=12] [--append] */
const fs = require('fs'), path = require('path'), E = require('./engine.js'), open = require('./stockfish.cjs');
const per = +process.argv[2] || 12, FILE = path.join(__dirname, '../assets/content/puzzles.json');
const old = process.argv.includes('--append') && fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : [];
const quota = { m1: ['beginner', per / 2], hang: ['beginner', per / 2], m2: ['intermediate', per / 2], fork: ['intermediate', per / 2], m3: ['advanced', per / 2], deep: ['advanced', per / 2] };
const got = { m1: 0, hang: 0, m2: 0, fork: 0, m3: 0, deep: 0 }, out = [], seen = new Set(old.map(p => p.fen));
const mat = p => p.b.reduce((s, v) => s + Math.sign(v) * E.VAL[Math.abs(v)], 0) * p.t;
function forks(p, m) { // pieces attacked by the moved piece after m that are worth more than it, or undefended
  const a = E.after(p, m), q = E.to(m), v = Math.abs(a.b[q]); a.t = -a.t; a.ep = -1;
  return E.legal(a).filter(x => E.from(x) === q && a.b[E.to(x)] && (Math.abs(a.b[E.to(x)]) > 1) && (E.VAL[Math.abs(a.b[E.to(x)])] > E.VAL[v] || !E.attacked(a.b, E.to(x), -a.t))).map(x => E.to(x)).concat(E.inCheck({ ...a, t: -a.t }) ? [a.k[1 - a.t]] : []);
}
(async () => {
  const sf = open(); await sf.ready();
  // Follow the best line while the solver's move stays unique; returns SAN list or null.
  async function solve(fen, plies, gap) {
    const line = []; let p = E.parse(fen);
    for (let i = 0; i < plies; i++) {
      const r = await sf.go(E.fen(p), 14, 2); if (!r.length) break;
      if (i % 2 === 0 && r[1] && (r[0].mate > 0 ? r[1].mate > 0 && !(i === plies - 1 && r[0].mate === 1) : r[0].cp - r[1].cp < gap)) return i ? line.slice(0, i - 1) : null;
      const m = E.find(p, r[0].pv[0]); line.push(E.san(p, m)); p = E.after(p, m);
    }
    return line;
  }
  for (let g = 0; g < 900 && Object.keys(quota).some(k => got[k] < quota[k][1]); g++) {
    let p = E.parse(E.START), prev = 0, used = 0;
    for (let ply = 0; ply < 110 && !E.status(p).over && used < 2; ply++) {
      const L = E.legal(p), f = E.fen(p);
      if (ply > 9 && L.length > 4 && !seen.has(f)) {
        const [a, b] = await sf.go(f, 9, 2);
        const uniq = b && (a.mate > 0 ? !(b.mate > 0) : a.cp - b.cp > 220 && a.cp > 180 && b.cp < 120);
        if (uniq && a.mate <= 3 && a.cp > 0) {
          const m = E.find(p, a.pv[0]); let kind = null, line = null, info = {};
          if (a.mate > 0) { kind = 'm' + a.mate; if (got[kind] < quota[kind][1]) { line = await solve(f, a.mate * 2 - 1, 0); if (line && line.length !== a.mate * 2 - 1) line = null; } }
          else {
            const cap = Math.abs(p.b[E.to(m)]), tgt = E.to(m), fk = forks(p, m);
            if (cap > 1 && !E.attacked(p.b, tgt, -p.t) && got.hang < quota.hang[1]) { kind = 'hang'; line = [E.san(p, m)]; info = { target: E.name(tgt) }; }
            else if (!cap && fk.length > 1 && got.fork < quota.fork[1]) { kind = 'fork'; info = { targets: fk.map(E.name) }; }
            else if (!cap && got.deep < quota.deep[1]) kind = 'deep';
            if (kind === 'fork' || kind === 'deep') {
              line = await solve(f, kind === 'fork' ? 3 : 5, 150);
              if (line && line.length < 3) line = null;
              if (line) { let q = p; for (const s of line) q = E.after(q, E.find(q, s)); info.gain = -mat(q) - mat(p); if (info.gain < 180) line = null; }
            }
          }
          if (kind && line && got[kind] < quota[kind][1]) {
            got[kind]++; used++; seen.add(f);
            out.push({ level: quota[kind][0], theme: kind, fen: f, line, ...info }); console.log(g, ply, kind, f, line.join(' '));
          }
        }
        prev = a.cp;
        if (Math.abs(prev) > 900 && ply > 30 && Math.random() < .2) break;
      }
      const r = E.analyze(f, ply < 6 ? { depth: 1, noise: 45 } : { depth: 2, noise: 55, time: 200 }); p = E.after(p, r.best);
    }
  }
  sf.close();
  const lv = ['beginner', 'intermediate', 'advanced'], all = old.concat(out).sort((a, b) => lv.indexOf(a.level) - lv.indexOf(b.level));
  let n = old.reduce((m, p) => Math.max(m, +p.id.slice(1)), 0); all.forEach(p => { if (!p.id) p.id = 'p' + ++n; });
  fs.writeFileSync(FILE, '[\n' + all.map(p => JSON.stringify(p)).join(',\n') + '\n]\n'); console.log('done', got);
})();
